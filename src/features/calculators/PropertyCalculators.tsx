import { Calculator, TrendingUp } from 'lucide-react'
import { useId, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  calculateEmi,
  calculateRentalYield,
  EMI_LIMITS,
  formatExactInr,
} from '@/features/calculators/calculators'
import { cn } from '@/lib/cn'
import { formatInrPrice, type TransactionType } from '@/lib/propertyFormat'

type CalculatorTab = 'emi' | 'yield'

interface PropertyCalculatorsProps {
  priceInr: number
  transactionType: TransactionType
}

/**
 * Interactive Home Loan EMI and Rental Yield / ROI calculators for property detail pages.
 */
export function PropertyCalculators({ priceInr, transactionType }: PropertyCalculatorsProps) {
  const showEmiTab = transactionType !== 'rent'
  const [activeTab, setActiveTab] = useState<CalculatorTab>(showEmiTab ? 'emi' : 'yield')

  const defaultPrincipal = useMemo(() => {
    if (transactionType === 'rent') return 0
    return Math.round(priceInr * 0.8)
  }, [priceInr, transactionType])

  const defaultYieldPrice = useMemo(() => {
    if (transactionType === 'rent') {
      // Rough illustrative capital value (~3.5% gross annual yield baseline)
      return Math.max(1_000_000, Math.round((priceInr * 12) / 0.035))
    }
    return Math.max(0, Math.round(priceInr))
  }, [priceInr, transactionType])

  const defaultMonthlyRent = useMemo(() => {
    if (transactionType === 'rent') return Math.max(0, Math.round(priceInr))
    // Illustrative starting rent (~0.3% monthly of sale price)
    return Math.max(5_000, Math.round((priceInr * 0.003) / 500) * 500)
  }, [priceInr, transactionType])

  const [principal, setPrincipal] = useState(defaultPrincipal)
  const [annualRate, setAnnualRate] = useState(8.5)
  const [tenureYears, setTenureYears] = useState(20)

  const [yieldPrice, setYieldPrice] = useState(defaultYieldPrice)
  const [monthlyRent, setMonthlyRent] = useState(defaultMonthlyRent)
  const [expensePct, setExpensePct] = useState(10)

  const emiId = useId()
  const rateId = useId()
  const tenureId = useId()
  const yieldPriceId = useId()
  const rentId = useId()
  const expenseId = useId()

  const emiResult = useMemo(
    () =>
      calculateEmi({
        principal,
        annualRatePercent: annualRate,
        tenureYears,
      }),
    [principal, annualRate, tenureYears],
  )

  const yieldResult = useMemo(
    () =>
      calculateRentalYield({
        propertyPrice: yieldPrice,
        monthlyRent,
        annualExpensePct: expensePct,
      }),
    [yieldPrice, monthlyRent, expensePct],
  )

  const resolvedTab: CalculatorTab = !showEmiTab ? 'yield' : activeTab

  return (
    <Card data-testid="property-calculators">
      <CardHeader className="gap-4 border-b border-border-subtle pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold tracking-wider text-accent-text uppercase">
              Financial Planning
            </span>
            <CardTitle className="mt-1">EMI &amp; Return Calculators</CardTitle>
          </div>
          <Badge variant="outline">Indicative Estimates</Badge>
        </div>

        <div
          role="tablist"
          aria-label="Financial calculator modes"
          className="inline-flex w-full flex-wrap gap-2 rounded-xl bg-muted/70 p-1.5 sm:w-auto"
        >
          {showEmiTab ? (
            <button
              type="button"
              role="tab"
              id="calc-tab-emi"
              aria-selected={resolvedTab === 'emi'}
              aria-controls="calc-panel-emi"
              data-testid="calc-tab-emi"
              onClick={() => {
                setActiveTab('emi')
              }}
              className={cn(
                'inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors sm:flex-initial',
                resolvedTab === 'emi'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink',
              )}
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Home Loan EMI</span>
            </button>
          ) : null}

          <button
            type="button"
            role="tab"
            id="calc-tab-yield"
            aria-selected={resolvedTab === 'yield'}
            aria-controls="calc-panel-yield"
            data-testid="calc-tab-yield"
            onClick={() => {
              setActiveTab('yield')
            }}
            className={cn(
              'inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors sm:flex-initial',
              resolvedTab === 'yield'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink',
            )}
          >
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            <span>Rental Yield &amp; ROI</span>
          </button>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {resolvedTab === 'emi' && showEmiTab ? (
          <div
            role="tabpanel"
            id="calc-panel-emi"
            aria-labelledby="calc-tab-emi"
            className="grid gap-8 lg:grid-cols-12"
          >
            <div className="space-y-5 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={emiId}>Loan Principal (INR)</Label>
                  <span className="text-xs font-semibold text-accent-text">
                    {formatInrPrice(principal)}
                  </span>
                </div>
                <Input
                  id={emiId}
                  data-testid="emi-principal-input"
                  type="number"
                  min={EMI_LIMITS.minPrincipal}
                  max={EMI_LIMITS.maxPrincipal}
                  step={50000}
                  value={principal}
                  onChange={(e) => {
                    const next = Number(e.target.value)
                    setPrincipal(Number.isFinite(next) ? next : 0)
                  }}
                  className="mt-1.5"
                />
                <input
                  type="range"
                  aria-label="Adjust loan principal"
                  min={0}
                  max={Math.max(priceInr, 20_000_000)}
                  step={50000}
                  value={Math.min(principal, Math.max(priceInr, 20_000_000))}
                  onChange={(e) => {
                    setPrincipal(Number(e.target.value))
                  }}
                  className="mt-2 h-6 w-full cursor-pointer accent-copper"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={rateId}>Interest Rate (% p.a.)</Label>
                    <span className="text-xs font-semibold text-ink-secondary">{annualRate}%</span>
                  </div>
                  <Input
                    id={rateId}
                    data-testid="emi-rate-input"
                    type="number"
                    min={EMI_LIMITS.minRate}
                    max={EMI_LIMITS.maxRate}
                    step={0.1}
                    value={annualRate}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setAnnualRate(Number.isFinite(next) ? next : 0)
                    }}
                    className="mt-1.5"
                  />
                  <input
                    type="range"
                    aria-label="Adjust annual interest rate"
                    min={0}
                    max={18}
                    step={0.1}
                    value={Math.min(annualRate, 18)}
                    onChange={(e) => {
                      setAnnualRate(Number(e.target.value))
                    }}
                    className="mt-2 h-6 w-full cursor-pointer accent-copper"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={tenureId}>Tenure (Years)</Label>
                    <span className="text-xs font-semibold text-ink-secondary">
                      {tenureYears} yrs
                    </span>
                  </div>
                  <Input
                    id={tenureId}
                    data-testid="emi-tenure-input"
                    type="number"
                    min={EMI_LIMITS.minTenureYears}
                    max={EMI_LIMITS.maxTenureYears}
                    step={1}
                    value={tenureYears}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setTenureYears(Number.isFinite(next) ? next : 1)
                    }}
                    className="mt-1.5"
                  />
                  <input
                    type="range"
                    aria-label="Adjust loan tenure in years"
                    min={1}
                    max={30}
                    step={1}
                    value={Math.min(tenureYears, 30)}
                    onChange={(e) => {
                      setTenureYears(Number(e.target.value))
                    }}
                    className="mt-2 h-6 w-full cursor-pointer accent-copper"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-muted/50 p-5 lg:col-span-6">
              <div>
                <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                  Estimated Monthly EMI
                </p>
                <p
                  data-testid="emi-monthly-output"
                  className="mt-1 font-display text-3xl font-bold text-ink sm:text-4xl"
                >
                  {formatExactInr(emiResult.monthlyEmi)}
                  <span className="ml-1 text-base font-medium text-ink-secondary">/mo</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-border-subtle pt-4">
                <div>
                  <p className="text-xs text-ink-secondary">Total Interest</p>
                  <p
                    data-testid="emi-interest-output"
                    className="mt-0.5 text-base font-bold text-accent-text"
                  >
                    {formatExactInr(emiResult.totalInterest)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-secondary">Total Payable</p>
                  <p data-testid="emi-total-output" className="mt-0.5 text-base font-bold text-ink">
                    {formatExactInr(emiResult.totalPayable)}
                  </p>
                </div>
              </div>

              <div>
                <div
                  role="img"
                  aria-label={`Principal share ${String(emiResult.principalSharePct)}%, interest share ${String(emiResult.interestSharePct)}%`}
                  className="flex h-3.5 w-full overflow-hidden rounded-full bg-border-subtle"
                >
                  <div
                    className="bg-navy transition-all duration-300 dark:bg-gold"
                    style={{ width: `${String(emiResult.principalSharePct)}%` }}
                  />
                  <div
                    className="bg-copper transition-all duration-300"
                    style={{ width: `${String(emiResult.interestSharePct)}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-navy dark:bg-gold" aria-hidden="true" />
                    Principal: {emiResult.principalSharePct}% ({formatInrPrice(emiResult.principal)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-copper" aria-hidden="true" />
                    Interest: {emiResult.interestSharePct}% ({formatInrPrice(emiResult.totalInterest)})
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="tabpanel"
            id="calc-panel-yield"
            aria-labelledby="calc-tab-yield"
            className="grid gap-8 lg:grid-cols-12"
          >
            <div className="space-y-5 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={yieldPriceId}>Property Value (INR)</Label>
                  <span className="text-xs font-semibold text-accent-text">
                    {formatInrPrice(yieldPrice)}
                  </span>
                </div>
                <Input
                  id={yieldPriceId}
                  data-testid="yield-price-input"
                  type="number"
                  min={0}
                  step={100000}
                  value={yieldPrice}
                  onChange={(e) => {
                    const next = Number(e.target.value)
                    setYieldPrice(Number.isFinite(next) ? next : 0)
                  }}
                  className="mt-1.5"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor={rentId}>Expected Monthly Rent (INR)</Label>
                  <Input
                    id={rentId}
                    data-testid="yield-rent-input"
                    type="number"
                    min={0}
                    step={1000}
                    value={monthlyRent}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setMonthlyRent(Number.isFinite(next) ? next : 0)
                    }}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor={expenseId}>Maintenance / Vacancy (%)</Label>
                  <Input
                    id={expenseId}
                    data-testid="yield-expense-input"
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    value={expensePct}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setExpensePct(Number.isFinite(next) ? next : 0)
                    }}
                    className="mt-1.5"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-muted/50 p-5 lg:col-span-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    Gross Annual Yield
                  </p>
                  <p
                    data-testid="yield-gross-output"
                    className="mt-1 font-display text-3xl font-bold text-ink"
                  >
                    {yieldResult.grossYieldPct.toFixed(2)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    Net Est. Yield
                  </p>
                  <p
                    data-testid="yield-net-output"
                    className="mt-1 font-display text-3xl font-bold text-accent-text"
                  >
                    {yieldResult.netYieldPct.toFixed(2)}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-border-subtle pt-4">
                <div>
                  <p className="text-xs text-ink-secondary">Gross Annual Rent</p>
                  <p className="mt-0.5 text-base font-bold text-ink">
                    {formatExactInr(yieldResult.grossAnnualRent)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-secondary">Payback Period</p>
                  <p
                    data-testid="yield-payback-output"
                    className="mt-0.5 text-base font-bold text-ink"
                  >
                    {yieldResult.paybackYears !== null
                      ? `${yieldResult.paybackYears.toFixed(1)} yrs`
                      : '—'}
                  </p>
                </div>
              </div>

              <p className="text-xs text-ink-secondary">
                Net yield deducts {yieldResult.annualExpensePct}% for maintenance, tax, or vacancy.
                Actual returns vary by lease terms and Greater Noida sector demand.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
