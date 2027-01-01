'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "us-183-test",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "US",
    "jurisdiction": "United States (Federal — IRS & USCIS)",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-15",
    "authority": "Internal Revenue Service (IRC Sec. 7701(b)(3)/(b)(5), Pub. 519) & USCIS (8 C.F.R. § 214.2(f)(10)(ii)(E), § 214.1(l)(2))",
    "officialUrl": "https://www.irs.gov/individuals/international-taxpayers/substantial-presence-test",
    "checkedAt": "2026-12-31",
    "timeZone": "America/New_York",
    "sources": [
      "IRS Substantial Presence Test (IRC Sec. 7701(b)(3)): https://www.irs.gov/individuals/international-taxpayers/substantial-presence-test",
      "IRS Publication 519 — U.S. Tax Guide for Aliens (Exempt Individuals, Form 8840 Closer Connection): https://www.irs.gov/publications/p519",
      "8 C.F.R. § 214.2(f)(10)(ii)(E) — OPT 90-day / STEM OPT 150-day aggregate unemployment cap",
      "8 C.F.R. § 214.1(l)(2) — H-1B up to 60 consecutive calendar-day grace period capped by I-94 expiration"
    ],
    "exclusions": [
      "Does not evaluate Form 8840 Closer Connection Exception eligibility, tax treaty tie-breakers, dual-status years, or F-1 5-year lifetime history automatically.",
      "Does not verify live CBP I-94 records, SEVIS OPT reporting compliance, or pending USCIS petitions."
    ],
    "assumptions": [
      "SPT weighted days are computed in exact integer sixths (6*Y + 2*(Y-1) + 1*(Y-2) >= 1098) with zero intermediate rounding per IRS Pub. 519.",
      "Calendar day counts are inclusive UTC day differences to avoid DST 23h/25h drift."
    ]
  },
  "ruleSets": [
    {
      "id": "us-irs-spt-2026",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "us2026"
    }
  ],
  "format": {
    "currency": "XXX",
    "moneyDigits": 0,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "daysCurrentYear",
      "type": "integer",
      "min": "0",
      "max": "366",
      "default": "120",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "daysPriorYear1",
      "type": "integer",
      "min": "0",
      "max": "366",
      "default": "120",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "daysPriorYear2",
      "type": "integer",
      "min": "0",
      "max": "366",
      "default": "120",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "testingYearMaxDays",
      "type": "integer",
      "min": "365",
      "max": "366",
      "default": "365",
      "emptyValue": "365",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "exemptCurrent",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "exemptPrior1",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "exemptPrior2",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "optProgram",
      "type": "enum",
      "options": [
        "initial",
        "stem"
      ],
      "default": "initial",
      "privacy": "private",
      "required": false
    },
    {
      "id": "optWindowDays",
      "type": "integer",
      "min": "0",
      "max": "3660",
      "default": "0",
      "emptyValue": "0",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "optEmployedDays",
      "type": "integer",
      "min": "0",
      "max": "3660",
      "default": "0",
      "emptyValue": "0",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "h1bDeadlineOffsetDays",
      "type": "integer",
      "signed": true,
      "min": "-3660",
      "max": "60",
      "default": "60",
      "emptyValue": "60",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    },
    {
      "id": "h1bDaysSinceLastDay",
      "type": "integer",
      "signed": true,
      "min": "-3660",
      "max": "3660",
      "default": "0",
      "emptyValue": "0",
      "allowGrouping": false,
      "privacy": "private",
      "required": false
    }
  ],
  "params": {
    "us2026": {
      "zero": "0",
      "six": "6",
      "two": "2",
      "one": "1",
      "sptFloorDays": "31",
      "sptSafeFloorDays": "30",
      "sptThresholdDays": "183",
      "sptThresholdSixths": "1098",
      "sptMaxNonResidentSixths": "1097",
      "hundred": "100",
      "optInitialCap": "90",
      "optStemCap": "150",
      "warnThresholdDays": "15",
      "h1bMaxGraceDays": "60",
      "h1bWarnDays": "20",
      "h1bFinalDays": "10",
      "exemptFlagVal": "-1"
    }
  },
  "nodes": [
    {
      "id": "guardDaysY0",
      "op": "round.clamp",
      "args": [
        "$in.daysCurrentYear"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "366"
      },
      "errorField": "daysCurrentYear"
    },
    {
      "id": "guardDaysY1",
      "op": "round.clamp",
      "args": [
        "$in.daysPriorYear1"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "366"
      },
      "errorField": "daysPriorYear1"
    },
    {
      "id": "guardDaysY2",
      "op": "round.clamp",
      "args": [
        "$in.daysPriorYear2"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "366"
      },
      "errorField": "daysPriorYear2"
    },
    {
      "id": "countableY0",
      "op": "logic.if",
      "args": [
        "$in.exemptCurrent",
        "$p.zero",
        "$n.guardDaysY0"
      ]
    },
    {
      "id": "countableY1",
      "op": "logic.if",
      "args": [
        "$in.exemptPrior1",
        "$p.zero",
        "$n.guardDaysY1"
      ]
    },
    {
      "id": "countableY2",
      "op": "logic.if",
      "args": [
        "$in.exemptPrior2",
        "$p.zero",
        "$n.guardDaysY2"
      ]
    },
    {
      "id": "weightedSixthsY0",
      "op": "math.mul",
      "args": [
        "$n.countableY0",
        "$p.six"
      ]
    },
    {
      "id": "weightedSixthsY1",
      "op": "math.mul",
      "args": [
        "$n.countableY1",
        "$p.two"
      ]
    },
    {
      "id": "weightedSixthsY2",
      "op": "math.mul",
      "args": [
        "$n.countableY2",
        "$p.one"
      ]
    },
    {
      "id": "prevSixths",
      "op": "math.add",
      "args": [
        "$n.weightedSixthsY1",
        "$n.weightedSixthsY2"
      ]
    },
    {
      "id": "totalSixths",
      "op": "math.add",
      "args": [
        "$n.weightedSixthsY0",
        "$n.prevSixths"
      ]
    },
    {
      "id": "weightedHundredths",
      "op": "math.mulDivRound",
      "args": [
        "$n.totalSixths",
        "$p.hundred",
        "$p.six"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "met31",
      "op": "logic.gte",
      "args": [
        "$n.countableY0",
        "$p.sptFloorDays"
      ]
    },
    {
      "id": "met183",
      "op": "logic.gte",
      "args": [
        "$n.totalSixths",
        "$p.sptThresholdSixths"
      ]
    },
    {
      "id": "meetsSpt",
      "op": "logic.and",
      "args": [
        "$n.met31",
        "$n.met183"
      ]
    },
    {
      "id": "under183Current",
      "op": "logic.lt",
      "args": [
        "$n.countableY0",
        "$p.sptThresholdDays"
      ]
    },
    {
      "id": "closerConnectionCandidate",
      "op": "logic.and",
      "args": [
        "$n.meetsSpt",
        "$n.under183Current"
      ]
    },
    {
      "id": "safeDiffSixths",
      "op": "math.sub",
      "args": [
        "$p.sptMaxNonResidentSixths",
        "$n.prevSixths"
      ]
    },
    {
      "id": "maxByWeight",
      "op": "math.divRound",
      "args": [
        "$n.safeDiffSixths",
        "$p.six"
      ],
      "rounding": "FLOOR"
    },
    {
      "id": "flooredMaxSafe",
      "op": "math.max",
      "args": [
        "$p.sptSafeFloorDays",
        "$n.maxByWeight"
      ]
    },
    {
      "id": "maxSafeDays",
      "op": "math.min",
      "args": [
        "$in.testingYearMaxDays",
        "$n.flooredMaxSafe"
      ]
    },
    {
      "id": "rawSafeDaysLeft",
      "op": "math.sub",
      "args": [
        "$n.maxSafeDays",
        "$n.countableY0"
      ]
    },
    {
      "id": "clampedSafeDaysLeft",
      "op": "math.max",
      "args": [
        "$p.zero",
        "$n.rawSafeDaysLeft"
      ]
    },
    {
      "id": "safeDaysLeft",
      "op": "logic.if",
      "args": [
        "$in.exemptCurrent",
        "$p.exemptFlagVal",
        "$n.clampedSafeDaysLeft"
      ]
    },
    {
      "id": "rawExceededBy",
      "op": "math.sub",
      "args": [
        "$n.countableY0",
        "$n.maxSafeDays"
      ]
    },
    {
      "id": "clampedExceededBy",
      "op": "math.max",
      "args": [
        "$p.zero",
        "$n.rawExceededBy"
      ]
    },
    {
      "id": "exceededBy",
      "op": "logic.if",
      "args": [
        "$in.exemptCurrent",
        "$p.zero",
        "$n.clampedExceededBy"
      ]
    },
    {
      "id": "isOptStem",
      "op": "logic.eq",
      "args": [
        "$in.optProgram",
        {
          "literal": "stem"
        }
      ]
    },
    {
      "id": "optCap",
      "op": "logic.if",
      "args": [
        "$n.isOptStem",
        "$p.optStemCap",
        "$p.optInitialCap"
      ]
    },
    {
      "id": "optRawUsed",
      "op": "math.sub",
      "args": [
        "$in.optWindowDays",
        "$in.optEmployedDays"
      ]
    },
    {
      "id": "optUsed",
      "op": "math.max",
      "args": [
        "$p.zero",
        "$n.optRawUsed"
      ]
    },
    {
      "id": "optRemaining",
      "op": "math.sub",
      "args": [
        "$n.optCap",
        "$n.optUsed"
      ]
    },
    {
      "id": "optExceeded",
      "op": "logic.lt",
      "args": [
        "$n.optRemaining",
        "$p.zero"
      ]
    },
    {
      "id": "optNearCap",
      "op": "logic.lte",
      "args": [
        "$n.optRemaining",
        "$p.warnThresholdDays"
      ]
    },
    {
      "id": "h1bMinOffsetZero",
      "op": "math.max",
      "args": [
        "$p.zero",
        "$in.h1bDeadlineOffsetDays"
      ]
    },
    {
      "id": "h1bTotalWindow",
      "op": "math.min",
      "args": [
        "$p.h1bMaxGraceDays",
        "$n.h1bMinOffsetZero"
      ]
    },
    {
      "id": "h1bActiveEmployment",
      "op": "logic.lte",
      "args": [
        "$in.h1bDaysSinceLastDay",
        "$p.zero"
      ]
    },
    {
      "id": "h1bPastDeadline",
      "op": "logic.gt",
      "args": [
        "$in.h1bDaysSinceLastDay",
        "$in.h1bDeadlineOffsetDays"
      ]
    },
    {
      "id": "h1bDiffRem",
      "op": "math.sub",
      "args": [
        "$in.h1bDeadlineOffsetDays",
        "$in.h1bDaysSinceLastDay"
      ]
    },
    {
      "id": "h1bRemaining",
      "op": "logic.if",
      "args": [
        "$n.h1bActiveEmployment",
        "$n.h1bTotalWindow",
        "$n.h1bDiffRem"
      ]
    },
    {
      "id": "h1bDayNumPostStart",
      "op": "logic.if",
      "args": [
        "$n.h1bPastDeadline",
        "$n.h1bTotalWindow",
        "$in.h1bDaysSinceLastDay"
      ]
    },
    {
      "id": "h1bDayNumber",
      "op": "logic.if",
      "args": [
        "$n.h1bActiveEmployment",
        "$p.zero",
        "$n.h1bDayNumPostStart"
      ]
    },
    {
      "id": "h1bCappedByI94",
      "op": "logic.lt",
      "args": [
        "$in.h1bDeadlineOffsetDays",
        "$p.h1bMaxGraceDays"
      ]
    }
  ],
  "outputs": [
    {
      "id": "countableY0",
      "ref": "$n.countableY0",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "countableY1",
      "ref": "$n.countableY1",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "countableY2",
      "ref": "$n.countableY2",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "weightedSixthsY0",
      "ref": "$n.weightedSixthsY0",
      "type": "integer",
      "unit": "sixths"
    },
    {
      "id": "weightedSixthsY1",
      "ref": "$n.weightedSixthsY1",
      "type": "integer",
      "unit": "sixths"
    },
    {
      "id": "weightedSixthsY2",
      "ref": "$n.weightedSixthsY2",
      "type": "integer",
      "unit": "sixths"
    },
    {
      "id": "totalSixths",
      "ref": "$n.totalSixths",
      "type": "integer",
      "unit": "sixths"
    },
    {
      "id": "weightedHundredths",
      "ref": "$n.weightedHundredths",
      "type": "decimal",
      "scale": 2,
      "unit": "days"
    },
    {
      "id": "met31",
      "ref": "$n.met31",
      "type": "boolean"
    },
    {
      "id": "met183",
      "ref": "$n.met183",
      "type": "boolean"
    },
    {
      "id": "meetsSpt",
      "ref": "$n.meetsSpt",
      "type": "boolean"
    },
    {
      "id": "closerConnectionCandidate",
      "ref": "$n.closerConnectionCandidate",
      "type": "boolean"
    },
    {
      "id": "maxSafeDays",
      "ref": "$n.maxSafeDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "safeDaysLeft",
      "ref": "$n.safeDaysLeft",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "exceededBy",
      "ref": "$n.exceededBy",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "optCap",
      "ref": "$n.optCap",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "optUsed",
      "ref": "$n.optUsed",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "optRemaining",
      "ref": "$n.optRemaining",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "optExceeded",
      "ref": "$n.optExceeded",
      "type": "boolean"
    },
    {
      "id": "optNearCap",
      "ref": "$n.optNearCap",
      "type": "boolean"
    },
    {
      "id": "h1bTotalWindow",
      "ref": "$n.h1bTotalWindow",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "h1bActiveEmployment",
      "ref": "$n.h1bActiveEmployment",
      "type": "boolean"
    },
    {
      "id": "h1bPastDeadline",
      "ref": "$n.h1bPastDeadline",
      "type": "boolean"
    },
    {
      "id": "h1bRemaining",
      "ref": "$n.h1bRemaining",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "h1bDayNumber",
      "ref": "$n.h1bDayNumber",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "h1bCappedByI94",
      "ref": "$n.h1bCappedByI94",
      "type": "boolean"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "kpi",
        "refs": [
          "weightedHundredths",
          "safeDaysLeft",
          "optRemaining",
          "h1bRemaining"
        ]
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "spt",
      "opt",
      "h1b"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "US-SPT-120-120-120-NONRESIDENT",
      "US-SPT-123-120-120-RESIDENT",
      "US-SPT-30-365-365-FLOOR-FAIL",
      "US-SPT-183-0-0-EXACT-CURRENT",
      "US-SPT-31-365-365-FLOOR-PASS",
      "US-SPT-122-122-121-1097-NO-ROUND-UP",
      "US-SPT-F1-EXEMPT-250-ZEROED",
      "US-OPT-INITIAL-90D-20USED",
      "US-OPT-STEM-150D-160USED-EXCEEDED",
      "US-H1B-60D-I94-CAPPED-30LEFT"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
