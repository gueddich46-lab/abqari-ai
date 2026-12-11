"""BECHIR MEMORY ENGINE: verified evidence layer, independent of any AI provider.

This is not an NL parser. A caller must resolve a request to confirmed entity,
attribute and object identifiers; similarity alone never authorizes a fact.
No network, no generated personal information, no writes.
"""
from dataclasses import dataclass
from typing import Literal

@dataclass(frozen=True)
class Fact:
    id: str
    subject: str
    field: str
    value: str
    object_id: str = ""
    confirmed: bool = False
    active: bool = True
    polarity: Literal["positive", "negative"] = "positive"

@dataclass(frozen=True)
class Request:
    subject: str
    field: str
    object_id: str = ""
    resolved: bool = False
    polarity: Literal["positive", "negative"] = "positive"

@dataclass(frozen=True)
class Recall:
    status: str
    facts: tuple[Fact, ...] = ()

class EvidenceStore:
    def __init__(self, facts, *, collection_fields=()):
        self.facts = tuple(facts)
        ids = [f.id for f in self.facts]
        if len(set(ids)) != len(ids):
            raise ValueError("duplicate fact IDs")
        self.collection_fields = frozenset(collection_fields)
        if any(not f.id or not f.subject or not f.field or not f.value or f.polarity not in ("positive","negative") for f in self.facts):
            raise ValueError("invalid fact")

    def recall(self, request: Request) -> Recall:
        if (not request.resolved or not request.subject or not request.field
            or request.polarity not in ("positive","negative")):
            return Recall("unresolved_request")
        scoped = [f for f in self.facts if f.confirmed and f.active
                  and (f.subject, f.field, f.object_id) ==
                      (request.subject, request.field, request.object_id)]
        matches = [f for f in scoped if f.polarity == request.polarity]
        opposite_values = {f.value for f in scoped if f.polarity != request.polarity}
        if any(f.value in opposite_values for f in matches):
            return Recall("conflict")
        if not matches:
            return Recall("no_evidence")
        distinct = {}
        for fact in matches:
            distinct.setdefault(fact.value, fact)
        if request.field not in self.collection_fields and len(distinct) != 1:
            return Recall("conflict")
        return Recall("verified_evidence", tuple(distinct.values()))
