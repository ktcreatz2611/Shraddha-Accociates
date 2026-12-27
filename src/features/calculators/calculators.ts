export interface EmiInput {
  principal: number
  annualRatePercent: number
  tenureYears: number
}

export interface EmiResult {
  principal: number
  annualRatePercent: number
  tenureYears: number
  totalMonths: number
  monthlyEmi: number
  totalInterest: number
  totalPayable: number
  principalSharePct: number
  interestSharePct: number
}

export const EMI_LIMITS = {
  minPrincipal: 0,
  maxPrincipal: 500_000_000,
  minRate: 0,
  maxRate: 25,
  minTenureYears: 1,
  maxTenureYears: 40,
} as const

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

/**
 * Calculates reducing-balance Home Loan EMI with safe clamping and exact `0%` interest handling.
 */
export function calculateEmi(input: EmiInput): EmiResult {
  const principal = clampNumber(
    input.principal,
    EMI_LIMITS.minPrincipal,
    EMI_LIMITS.maxPrincipal,
    0,
  )
  const annualRatePercent = clampNumber(
    input.annualRatePercent,
    EMI_LIMITS.minRate,
    EMI_LIMITS.maxRate,
    8.5,
  )
  const tenureYears = Math.round(
    clampNumber(input.tenureYears, EMI_LIMITS.minTenureYears, EMI_LIMITS.maxTenureYears, 20),
  )

  const totalMonths = tenureYears * 12

  if (principal <= 0) {
    return {
      principal: 0,
      annualRatePercent,
      tenureYears,
      totalMonths,
      monthlyEmi: 0,
      totalInterest: 0,
      totalPayable: 0,
      principalSharePct: 0,
      interestSharePct: 0,
    }
  }

  let monthlyEmi: number
  if (annualRatePercent === 0) {
    monthlyEmi = principal / totalMonths
  } else {
    const monthlyRate = annualRatePercent / 12 / 100
    const factor = Math.pow(1 + monthlyRate, totalMonths)
    monthlyEmi = (principal * monthlyRate * factor) / (factor - 1)
  }

  const roundedEmi = Math.round(monthlyEmi)
  const totalPayable = Math.round(monthlyEmi * totalMonths)
  const totalInterest = Math.max(0, totalPayable - Math.round(principal))
  const principalSharePct =
    totalPayable > 0 ? Math.min(100, Math.max(0, (Math.round(principal) / totalPayable) * 100)) : 0
  const interestSharePct = totalPayable > 0 ? Math.max(0, 100 - principalSharePct) : 0

  return {
    principal: Math.round(principal),
    annualRatePercent,
    tenureYears,
    totalMonths,
    monthlyEmi: roundedEmi,
    totalInterest,
    totalPayable,
    principalSharePct: Number(principalSharePct.toFixed(1)),
    interestSharePct: Number(interestSharePct.toFixed(1)),
  }
}

export interface RentalYieldInput {
  propertyPrice: number
  monthlyRent: number
  annualExpensePct?: number
}

export interface RentalYieldResult {
  propertyPrice: number
  monthlyRent: number
  annualExpensePct: number
  grossAnnualRent: number
  netAnnualRent: number
  grossYieldPct: number
  netYieldPct: number
  paybackYears: number | null
}

/**
 * Calculates gross/net annual rental yield (%) and estimated payback period (years).
 * Defaults annual maintenance/vacancy/tax allowance to `10%` of gross annual rent.
 */
export function calculateRentalYield(input: RentalYieldInput): RentalYieldResult {
  const propertyPrice = clampNumber(input.propertyPrice, 0, 10_000_000_000, 0)
  const monthlyRent = clampNumber(input.monthlyRent, 0, 100_000_000, 0)
  const annualExpensePct = clampNumber(input.annualExpensePct ?? 10, 0, 60, 10)

  const grossAnnualRent = Math.round(monthlyRent * 12)
  const netAnnualRent = Math.round(grossAnnualRent * (1 - annualExpensePct / 100))

  if (propertyPrice <= 0 || grossAnnualRent <= 0) {
    return {
      propertyPrice: Math.round(propertyPrice),
      monthlyRent: Math.round(monthlyRent),
      annualExpensePct,
      grossAnnualRent,
      netAnnualRent,
      grossYieldPct: 0,
      netYieldPct: 0,
      paybackYears: null,
    }
  }

  const grossYieldPct = (grossAnnualRent / propertyPrice) * 100
  const netYieldPct = (netAnnualRent / propertyPrice) * 100
  const paybackYears = grossAnnualRent > 0 ? propertyPrice / grossAnnualRent : null

  return {
    propertyPrice: Math.round(propertyPrice),
    monthlyRent: Math.round(monthlyRent),
    annualExpensePct,
    grossAnnualRent,
    netAnnualRent,
    grossYieldPct: Number(grossYieldPct.toFixed(2)),
    netYieldPct: Number(netYieldPct.toFixed(2)),
    paybackYears: paybackYears !== null ? Number(paybackYears.toFixed(1)) : null,
  }
}

export function formatExactInr(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0'
  return `₹${new Intl.NumberFormat('en-IN').format(Math.round(Math.max(0, amount)))}`
}
