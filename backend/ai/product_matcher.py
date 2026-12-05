"""Fuzzy + semantic product matcher ranked by customer history and owner corrections."""

from __future__ import annotations

import difflib
import os
import re
from typing import Any, Dict, List, Optional, Sequence

import numpy as np
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from ai.trace_logger import log_trace
from utils.json_store import read_json, write_json

CORRECTIONS_FILE = "owner_corrections.json"

SEMANTIC_SYNONYMS: Dict[str, List[str]] = {
    "chawal": ["rice", "basmati", "super kernel rice", "sella rice", "broken rice", "tota chawal"],
    "rice": ["chawal", "basmati", "super kernel", "sella", "broken rice"],
    "anday": ["eggs", "egg", "anda", "farm eggs", "desi eggs"],
    "anda": ["eggs", "egg", "anday"],
    "eggs": ["anday", "anda", "egg"],
    "doodh": ["milk", "olpers milk", "tarang milk", "milkpak", "dairy milk"],
    "milk": ["doodh", "olpers", "tarang", "milkpak"],
    "cheeni": ["sugar", "shakar", "white sugar", "brown sugar"],
    "sugar": ["cheeni", "shakar"],
    "atta": ["wheat flour", "flour", "chakki atta", "maida"],
    "flour": ["atta", "wheat flour"],
    "tel": ["oil", "cooking oil", "banaspati", "ghee"],
    "oil": ["tel", "cooking oil", "ghee"],
    "ghee": ["banaspati ghee", "oil", "cooking oil", "desi ghee"],
    "chai": ["tea", "patti", "tapal danedar tea", "lipton", "chai patti"],
    "patti": ["tea", "chai", "tapal danedar tea"],
    "tea": ["chai", "patti", "tapal"],
    "namak": ["salt", "pink salt", "iodized salt"],
    "daal": ["lentils", "pulses", "daal chana", "daal masoor", "moong"],
}


class ProductMatch(BaseModel):
    """Single ranked product candidate."""

    name: str
    sku: Optional[str] = None
    unit: Optional[str] = None
    price: Optional[float] = None
    similarity_score: float = Field(..., ge=0.0, le=1.0)
    matched_via: str
    resolved_from_history: bool = False
    learned_from_owner: bool = False


class ProductMatchResult(BaseModel):
    """Result returned by fuzzy + semantic + history-ranked matching."""

    query: str
    matches: List[ProductMatch]
    needs_clarification: bool = False
    clarification_prompt: Optional[str] = None


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-zA-Z0-9\u0600-\u06FF\s]", " ", text.lower())).strip()


def _expand_semantic_text(text: str) -> str:
    norm = _normalize(text)
    tokens = norm.split()
    expanded_parts = [norm]
    for token in tokens:
        if token in SEMANTIC_SYNONYMS:
            expanded_parts.extend(SEMANTIC_SYNONYMS[token])
    for key, synonyms in SEMANTIC_SYNONYMS.items():
        if key in norm or any(syn in norm for syn in synonyms):
            expanded_parts.append(key)
            expanded_parts.extend(synonyms)
    return " ".join(expanded_parts)


def load_catalog_products() -> List[Dict[str, Any]]:
    return read_json("products.json", default=[])


def load_owner_corrections() -> Dict[str, str]:
    """Load owner-corrected term -> canonical product name mappings."""
    entries: List[Dict[str, str]] = read_json(CORRECTIONS_FILE, default=[])
    return {e["spoken_term"].strip().lower(): e["product_name"] for e in entries if "spoken_term" in e}


def record_owner_correction(spoken_term: str, product_name: str) -> None:
    """Persist a shop owner product correction so future matching improves."""
    entries: List[Dict[str, str]] = read_json(CORRECTIONS_FILE, default=[])
    norm = _normalize(spoken_term)
    if not norm:
        return
    entries = [e for e in entries if _normalize(e.get("spoken_term", "")) != norm]
    entries.append({"spoken_term": norm, "product_name": product_name})
    write_json(CORRECTIONS_FILE, entries)


def _get_customer_purchase_counts(customer_id: Optional[str]) -> tuple[Dict[str, int], set[str]]:
    """Return (purchase frequency by product name lower, favourite product names lower)."""
    if not customer_id:
        return {}, set()

    customers = read_json("customers.json", default=[])
    cust = next(
        (c for c in customers if c["customer_id"].strip().lower() == customer_id.strip().lower()),
        None,
    )
    favs = {f.strip().lower() for f in (cust.get("favourite_products", []) if cust else [])}

    counts: Dict[str, int] = {}
    orders = read_json("orders.json", default=[])
    for order in orders:
        if order["customer_id"].strip().lower() != customer_id.strip().lower():
            continue
        if order.get("status") == "cancelled":
            continue
        for it in order.get("items", []):
            key = it["name"].strip().lower()
            counts[key] = counts.get(key, 0) + 1
    return counts, favs


def _fuzzy_score(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, _normalize(a), _normalize(b)).ratio()


def _cosine_gemini_embeddings(
    query: str,
    candidate_texts: List[str],
    api_key: str,
    client: Any = None,
) -> Optional[List[float]]:
    try:
        from google import genai
    except ImportError:
        return None

    genai_client = client or genai.Client(api_key=api_key)
    all_texts = [_expand_semantic_text(query)] + [_expand_semantic_text(c) for c in candidate_texts]
    response = genai_client.models.embed_content(model="text-embedding-004", contents=all_texts)
    embeddings = [np.array(item.values, dtype=float) for item in response.embeddings]
    q_vec = embeddings[0].reshape(1, -1)
    c_vecs = np.vstack(embeddings[1:])
    scores = cosine_similarity(q_vec, c_vecs)[0]
    return [float(max(0.0, min(1.0, s))) for s in scores]


def _hybrid_semantic_fuzzy_scores(query: str, candidate_texts: List[str]) -> List[float]:
    expanded_query = _expand_semantic_text(query)
    expanded_candidates = [_expand_semantic_text(c) for c in candidate_texts]
    corpus = [expanded_query] + expanded_candidates

    word_vec = TfidfVectorizer(ngram_range=(1, 2), analyzer="word")
    word_mat = word_vec.fit_transform(corpus)
    word_scores = cosine_similarity(word_mat[0:1], word_mat[1:])[0]

    char_vec = TfidfVectorizer(ngram_range=(2, 4), analyzer="char_wb")
    char_mat = char_vec.fit_transform(corpus)
    char_scores = cosine_similarity(char_mat[0:1], char_mat[1:])[0]

    norm_q = _normalize(query)
    combined: List[float] = []
    for idx, cand in enumerate(candidate_texts):
        norm_c = _normalize(cand)
        fuzzy = _fuzzy_score(norm_q, norm_c)
        base_score = 0.50 * float(word_scores[idx]) + 0.30 * float(char_scores[idx]) + 0.20 * fuzzy
        if norm_q and norm_q == norm_c:
            base_score = 1.0
        elif norm_q and norm_q in norm_c:
            base_score = max(base_score, 0.85)
        elif norm_q in SEMANTIC_SYNONYMS and any(syn in norm_c for syn in SEMANTIC_SYNONYMS[norm_q]):
            base_score = max(base_score, 0.78)
        combined.append(round(min(1.0, max(0.0, base_score)), 4))
    return combined


def match_product(
    query: str,
    catalog: Optional[Sequence[Dict[str, Any] | str]] = None,
    customer_id: Optional[str] = None,
    top_k: int = 5,
    min_score: float = 0.2,
    use_gemini_embeddings: bool = False,
    gemini_client: Any = None,
    log_result: bool = False,
) -> ProductMatchResult:
    """Rank catalog products via fuzzy + semantic similarity, customer history, and owner corrections."""
    if not query or not query.strip():
        return ProductMatchResult(query=query, matches=[])

    raw_catalog = list(catalog) if catalog is not None else load_catalog_products()
    if not raw_catalog:
        return ProductMatchResult(query=query, matches=[])

    normalized_catalog: List[Dict[str, Any]] = []
    for item in raw_catalog:
        if isinstance(item, str):
            normalized_catalog.append({"name": item, "sku": None, "unit": None, "price": None})
        else:
            normalized_catalog.append(
                {
                    "name": item["name"],
                    "sku": item.get("sku"),
                    "unit": item.get("unit"),
                    "price": item.get("price"),
                }
            )

    candidate_names = [c["name"] for c in normalized_catalog]
    matched_via = "fuzzy_semantic_history"
    base_scores: Optional[List[float]] = None

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if use_gemini_embeddings and (api_key or gemini_client is not None):
        base_scores = _cosine_gemini_embeddings(
            query=query,
            candidate_texts=candidate_names,
            api_key=api_key,
            client=gemini_client,
        )
        if base_scores is not None:
            matched_via = "gemini_embeddings_history"

    if base_scores is None:
        base_scores = _hybrid_semantic_fuzzy_scores(query, candidate_names)

    purchase_counts, favourites = _get_customer_purchase_counts(customer_id)
    corrections = load_owner_corrections()
    norm_q = _normalize(query)
    corrected_target = corrections.get(norm_q, "").strip().lower()

    scored: List[tuple[Dict[str, Any], float, bool, bool]] = []
    generic_terms = {"rice", "chawal", "milk", "doodh", "sugar", "cheeni", "tea", "chai"}
    for cand, base in zip(normalized_catalog, base_scores):
        name_lower = cand["name"].strip().lower()
        from_history = name_lower in purchase_counts or name_lower in favourites
        from_owner = bool(corrected_target and name_lower == corrected_target)

        effective_base = base
        if norm_q in generic_terms and name_lower == norm_q and any(
            c["name"].strip().lower() in purchase_counts or c["name"].strip().lower() in favourites
            for c in normalized_catalog
            if c["name"].strip().lower() != norm_q and norm_q in c["name"].strip().lower()
        ):
            effective_base = min(base, 0.84)

        boost = 0.0
        if from_owner:
            boost += 0.22
        if name_lower in purchase_counts:
            boost += min(0.18, 0.12 + 0.02 * purchase_counts[name_lower])
        elif name_lower in favourites:
            boost += 0.10

        final_score = round(min(1.0, effective_base + boost), 4)
        scored.append((cand, final_score, from_history, from_owner))

    scored.sort(key=lambda entry: entry[1], reverse=True)

    matches: List[ProductMatch] = []
    for cand, score, from_history, from_owner in scored[:top_k]:
        if score < min_score:
            continue
        matches.append(
            ProductMatch(
                name=cand["name"],
                sku=cand.get("sku"),
                unit=cand.get("unit"),
                price=cand.get("price"),
                similarity_score=score,
                matched_via=matched_via,
                resolved_from_history=from_history,
                learned_from_owner=from_owner,
            )
        )

    # Check price-affecting ambiguity: e.g., generic "chawal" with no history/owner override
    needs_clarification = False
    clarification_prompt: Optional[str] = None
    if len(matches) >= 2:
        top = matches[0]
        exact_match = _normalize(top.name) == norm_q
        if not exact_match and not top.resolved_from_history and not top.learned_from_owner:
            close_price_variants = [
                m
                for m in matches[:4]
                if m.similarity_score >= 0.72 and m.price is not None
            ]
            distinct_prices = {m.price for m in close_price_variants}
            if len(close_price_variants) >= 2 and len(distinct_prices) >= 2:
                needs_clarification = True
                opts = ", ".join(
                    f"{m.name} (Rs {int(m.price)}/{m.unit or 'unit'})"
                    for m in close_price_variants
                )
                clarification_prompt = f"Multiple options match '{query}': {opts}. Which one would you like?"

    result = ProductMatchResult(
        query=query,
        matches=matches,
        needs_clarification=needs_clarification,
        clarification_prompt=clarification_prompt,
    )
    if log_result:
        top_conf = matches[0].similarity_score if matches else 0.0
        log_trace(
            stage="product_matching",
            customer_id=customer_id,
            input_data={"query": query, "top_k": top_k},
            extracted_output=result.model_dump(mode="json"),
            confidence_score=top_conf,
            model_name=matched_via,
        )
    return result
