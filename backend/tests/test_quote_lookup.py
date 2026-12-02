from app.services.quote_lookup import find_quote_chunk

CHUNKS = [
    {
        "chunk_id": "doc:p1:c1",
        "text": "1. Objective\nTo provide financial assistance to meritorious students.",
    },
    {
        "chunk_id": "doc:p2:c1",
        "text": (
            "v. Students with gross parental/family income upto ₹ 4.5 lakh per\n"
            "annum are eligible for scholarship."
        ),
    },
]


def test_finds_the_chunk_that_holds_the_quote() -> None:
    assert find_quote_chunk("income upto ₹ 4.5 lakh per annum", CHUNKS) == "doc:p2:c1"


def test_ignores_line_breaks_and_capital_letters() -> None:
    assert find_quote_chunk("TO PROVIDE financial   assistance", CHUNKS) == "doc:p1:c1"


def test_made_up_quote_is_not_found() -> None:
    assert find_quote_chunk("students must have a laptop", CHUNKS) is None
