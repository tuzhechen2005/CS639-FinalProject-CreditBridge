"""AI matching module: suggests UW–Madison equivalents for an outside course.

The rest of the backend uses only what is exported here.
"""

from .errors import InvalidMatchInput, MatchingError, MatchingUnavailable
from .schema import Candidate, MatchResult, Recommendation
from .service import match_course

__all__ = [
    "Candidate",
    "InvalidMatchInput",
    "MatchResult",
    "MatchingError",
    "MatchingUnavailable",
    "Recommendation",
    "match_course",
]
