import { describe, expect, it } from 'vitest'

import {
  calculateEmi,
  calculateRentalYield,
  formatExactInr,
} from '@/features/calculators/calculators'

describe('financial calculators', () => {
  it('calculates reducing-balance Home Loan EMI accurately', () => {
    // ₹1,00,00,000 at 8.5% for 20 years => ~₹86,782/month
    const result = calculateEmi({
      principal: 10_000_000,
      annualRatePercent: 8.5,
      tenureYears: 20,
    })

    expect(result.monthlyEmi).toBe(86_782)
    expect(result.totalMonths).toBe(240)
    expect(result.totalPayable).toBeGreaterThan(result.principal)
    expect(result.totalInterest).toBe(result.totalPayable - result.principal)
    expect(result.principalSharePct + result.interestSharePct).toBeCloseTo(100, 1)
  })

  it('handles 0% interest rate without NaN or division by zero', () => {
    const result = calculateEmi({
      principal: 1_200_000,
      annualRatePercent: 0,
      tenureYears: 10,
    })

    expect(result.monthlyEmi).toBe(10_000)
    expect(result.totalInterest).toBe(0)
    expect(result.totalPayable).toBe(1_200_000)
    expect(result.principalSharePct).toBe(100)
    expect(result.interestSharePct).toBe(0)
  })

  it('clamps invalid, negative, and extreme EMI inputs safely', () => {
    const neg = calculateEmi({
      principal: -500_000,
      annualRatePercent: -3,
      tenureYears: 0,
    })
    expect(neg.principal).toBe(0)
    expect(neg.annualRatePercent).toBe(0)
    expect(neg.tenureYears).toBe(1)
    expect(neg.monthlyEmi).toBe(0)

    const huge = calculateEmi({
      principal: 999_999_999_999,
      annualRatePercent: 80,
      tenureYears: 99,
    })
    expect(huge.principal).toBe(500_000_000)
    expect(huge.annualRatePercent).toBe(25)
    expect(huge.tenureYears).toBe(40)
    expect(Number.isFinite(huge.monthlyEmi)).toBe(true)
  })

  it('calculates gross yield, net yield, and payback years accurately', () => {
    const result = calculateRentalYield({
      propertyPrice: 10_000_000,
      monthlyRent: 40_000,
      annualExpensePct: 10,
    })

    expect(result.grossAnnualRent).toBe(480_000)
    expect(result.netAnnualRent).toBe(432_000)
    expect(result.grossYieldPct).toBe(4.8)
    expect(result.netYieldPct).toBe(4.32)
    expect(result.paybackYears).toBe(20.8)
  })

  it('handles zero property price or zero rent gracefully in yield calculator', () => {
    const zeroPrice = calculateRentalYield({
      propertyPrice: 0,
      monthlyRent: 30_000,
    })
    expect(zeroPrice.grossYieldPct).toBe(0)
    expect(zeroPrice.netYieldPct).toBe(0)
    expect(zeroPrice.paybackYears).toBeNull()

    const zeroRent = calculateRentalYield({
      propertyPrice: 8_000_000,
      monthlyRent: 0,
    })
    expect(zeroRent.grossYieldPct).toBe(0)
    expect(zeroRent.paybackYears).toBeNull()
  })

  it('formats exact INR values using Indian grouping', () => {
    expect(formatExactInr(86_782)).toBe('₹86,782')
    expect(formatExactInr(10_000_000)).toBe('₹1,00,00,000')
    expect(formatExactInr(-50)).toBe('₹0')
  })
})
