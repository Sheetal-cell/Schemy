from app.schemas.eligibility import SchemeVerdict

ORDER = {"ELIGIBLE": 0, "NEEDS_INFO": 1, "NOT_ELIGIBLE": 2, "UNCERTAIN": 3}


def rank_verdicts(verdicts: list[SchemeVerdict]) -> list[SchemeVerdict]:
    return sorted(verdicts, key=lambda v: (ORDER[v.verdict], 0 if v.near_miss else 1))
