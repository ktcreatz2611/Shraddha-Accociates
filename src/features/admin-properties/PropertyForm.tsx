import { AlertCircle, Box, Plus, Save, X } from 'lucide-react'
import { type SubmitEvent, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  formatInrPrice,
  propertyFormSchema,
  type PropertyFormValues,
  slugifyTitle,
} from '@/features/admin-properties/schemas'
import {
  type ActivePartnerOption,
  AMENITY_PRESETS,
  CATEGORY_LABELS,
  FACING_OPTIONS,
  GREATER_NOIDA_SECTORS,
  type PropertyCategory,
  type PropertyRecord,
  type PropertyStatus,
  STATUS_LABELS,
  TRANSACTION_LABELS,
  type TransactionType,
  UNIT_LAYOUT_PRESET_OPTIONS,
  type UnitLayoutPreset,
} from '@/features/admin-properties/types'

interface PropertyFormProps {
  mode: 'create' | 'edit'
  initialProperty?: PropertyRecord
  partners: ActivePartnerOption[]
  defaultPartnerId?: string | null
  isSubmitting: boolean
  serverError: string | null
  onSubmit: (values: PropertyFormValues) => void
  onCancel: () => void
}

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? Math.trunc(num) : NaN
}

function parseRequiredNumber(value: string): number {
  const trimmed = value.trim()
  if (trimmed === '') return NaN
  return Number(trimmed)
}

function defaultPreset(category: PropertyCategory): UnitLayoutPreset {
  if (category === 'commercial') return 'commercial_shop'
  if (category === 'industrial') return 'industrial_plot'
  return '3bhk'
}

/**
 * Zod-validated Property Create/Edit form with auto-slug, live INR preview,
 * Greater Noida sector quick-pick chips, amenities selector, and 3D Floor-Plate Configurator.
 */
export function PropertyForm({
  mode,
  initialProperty,
  partners,
  defaultPartnerId = null,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
}: PropertyFormProps) {
  const [title, setTitle] = useState(initialProperty?.title ?? '')
  const [slug, setSlug] = useState(initialProperty?.slug ?? '')
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === 'edit')
  const [transactionType, setTransactionType] = useState<TransactionType>(
    initialProperty?.transaction_type ?? 'sale',
  )
  const [category, setCategory] = useState<PropertyCategory>(
    initialProperty?.category ?? 'residential',
  )
  const [status, setStatus] = useState<PropertyStatus>(initialProperty?.status ?? 'draft')
  const [priceInr, setPriceInr] = useState(
    initialProperty ? String(initialProperty.price_inr) : '',
  )
  const [areaSqft, setAreaSqft] = useState(
    initialProperty ? String(initialProperty.area_sqft) : '',
  )
  const [bedrooms, setBedrooms] = useState(
    initialProperty?.bedrooms !== null && initialProperty?.bedrooms !== undefined
      ? String(initialProperty.bedrooms)
      : '',
  )
  const [bathrooms, setBathrooms] = useState(
    initialProperty?.bathrooms !== null && initialProperty?.bathrooms !== undefined
      ? String(initialProperty.bathrooms)
      : '',
  )
  const [floorNumber, setFloorNumber] = useState(
    initialProperty?.floor_number !== null && initialProperty?.floor_number !== undefined
      ? String(initialProperty.floor_number)
      : '',
  )
  const [totalFloors, setTotalFloors] = useState(
    initialProperty?.total_floors !== null && initialProperty?.total_floors !== undefined
      ? String(initialProperty.total_floors)
      : '',
  )
  const [facing, setFacing] = useState(initialProperty?.facing ?? '')
  const [sectorLocation, setSectorLocation] = useState(initialProperty?.sector_location ?? '')
  const [address, setAddress] = useState(initialProperty?.address ?? '')
  const [amenities, setAmenities] = useState<string[]>(initialProperty?.amenities ?? [])
  const [customAmenity, setCustomAmenity] = useState('')
  const [description, setDescription] = useState(initialProperty?.description ?? '')
  const [assignedPartnerId, setAssignedPartnerId] = useState(
    initialProperty?.assigned_partner_id ?? defaultPartnerId ?? '',
  )

  // 3D Floor-Plate Configurator state
  const [towerFloors, setTowerFloors] = useState(
    String(initialProperty?.three_d_config.tower_floors ?? 12),
  )
  const [highlightedFloor, setHighlightedFloor] = useState(
    String(initialProperty?.three_d_config.highlighted_floor ?? 4),
  )
  const [unitLayoutPreset, setUnitLayoutPreset] = useState<UnitLayoutPreset>(
    initialProperty?.three_d_config.unit_layout_preset ?? defaultPreset(category),
  )

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const pricePreview = useMemo(() => {
    const parsed = Number(priceInr)
    if (!priceInr.trim() || !Number.isFinite(parsed) || parsed < 0) return null
    return formatInrPrice(parsed, transactionType)
  }, [priceInr, transactionType])

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle)
    if (!slugManuallyEdited) {
      setSlug(slugifyTitle(nextTitle))
    }
  }

  function handleCategoryChange(nextCategory: PropertyCategory) {
    setCategory(nextCategory)
    if (mode === 'create') {
      setUnitLayoutPreset(defaultPreset(nextCategory))
    }
  }

  function toggleAmenity(amenity: string) {
    setAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((item) => item !== amenity) : [...prev, amenity],
    )
  }

  function addCustomAmenity() {
    const trimmed = customAmenity.trim()
    if (!trimmed) return
    if (!amenities.includes(trimmed)) {
      setAmenities((prev) => [...prev, trimmed])
    }
    setCustomAmenity('')
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const candidate = {
      title,
      slug,
      transaction_type: transactionType,
      category,
      status,
      price_inr: parseRequiredNumber(priceInr),
      area_sqft: parseRequiredNumber(areaSqft),
      bedrooms: parseOptionalInt(bedrooms),
      bathrooms: parseOptionalInt(bathrooms),
      floor_number: parseOptionalInt(floorNumber),
      total_floors: parseOptionalInt(totalFloors),
      facing: facing.trim() === '' ? null : facing.trim(),
      sector_location: sectorLocation,
      address,
      amenities,
      description,
      three_d_config: {
        tower_floors: parseRequiredNumber(towerFloors),
        highlighted_floor: parseRequiredNumber(highlightedFloor),
        unit_layout_preset: unitLayoutPreset,
      },
      assigned_partner_id: assignedPartnerId.trim() === '' ? null : assignedPartnerId.trim(),
    }

    const parsed = propertyFormSchema.safeParse(candidate)
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'form'
        nextErrors[key] ??= issue.message
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    onSubmit(parsed.data)
  }

  const parsedTowerFloors = Math.min(80, Math.max(1, Number(towerFloors) || 1))
  const parsedHighlighted = Math.min(parsedTowerFloors, Math.max(0, Number(highlightedFloor) || 0))
  const previewFloors = Math.min(parsedTowerFloors, 16)
  const previewActiveIndex = Math.round((parsedHighlighted / parsedTowerFloors) * previewFloors)

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6"
      data-testid="property-form"
    >
      {serverError ? (
        <div
          role="alert"
          data-testid="property-form-error"
          className="flex items-start gap-3 rounded-xl border border-red-400/60 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-100"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {/* Section 1: Core Details */}
      <Card>
        <CardHeader>
          <CardTitle>Core Listing Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="prop-title">Listing Title *</Label>
            <Input
              id="prop-title"
              value={title}
              onChange={(e) => {
                handleTitleChange(e.target.value)
              }}
              placeholder="e.g., Sunlit 3BHK Corner Residence — Alpha-1"
              hasError={Boolean(fieldErrors.title)}
              aria-invalid={Boolean(fieldErrors.title)}
              data-testid="prop-title-input"
            />
            {fieldErrors.title ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.title}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="prop-slug">URL Slug *</Label>
              <button
                type="button"
                onClick={() => {
                  setSlugManuallyEdited(false)
                  setSlug(slugifyTitle(title))
                }}
                className="cursor-pointer text-xs font-semibold text-accent-text hover:underline"
              >
                Regenerate from title
              </button>
            </div>
            <Input
              id="prop-slug"
              value={slug}
              onChange={(e) => {
                setSlugManuallyEdited(true)
                setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))
              }}
              placeholder="sunlit-3bhk-corner-residence-alpha-1"
              className="font-mono text-xs sm:text-sm"
              hasError={Boolean(fieldErrors.slug)}
              aria-invalid={Boolean(fieldErrors.slug)}
              data-testid="prop-slug-input"
            />
            {fieldErrors.slug ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.slug}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">
                Public route preview: <span className="font-mono">/properties/{slug || 'your-slug'}</span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-transaction">Transaction Type *</Label>
            <Select
              id="prop-transaction"
              value={transactionType}
              onChange={(e) => {
                setTransactionType(e.target.value as TransactionType)
              }}
              data-testid="prop-transaction-select"
            >
              {(Object.entries(TRANSACTION_LABELS) as [TransactionType, string][]).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-category">Category *</Label>
            <Select
              id="prop-category"
              value={category}
              onChange={(e) => {
                handleCategoryChange(e.target.value as PropertyCategory)
              }}
              data-testid="prop-category-select"
            >
              {(Object.entries(CATEGORY_LABELS) as [PropertyCategory, string][]).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-status">Listing Status *</Label>
            <Select
              id="prop-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as PropertyStatus)
              }}
              data-testid="prop-status-select"
            >
              {(Object.entries(STATUS_LABELS) as [PropertyStatus, string][]).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-partner">Assigned Partner</Label>
            <Select
              id="prop-partner"
              value={assignedPartnerId}
              onChange={(e) => {
                setAssignedPartnerId(e.target.value)
              }}
              data-testid="prop-partner-select"
            >
              <option value="">Unassigned</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.full_name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="prop-price">Price (INR) *</Label>
              {pricePreview ? (
                <Badge variant="gold" data-testid="prop-price-preview">
                  {pricePreview}
                </Badge>
              ) : null}
            </div>
            <Input
              id="prop-price"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={priceInr}
              onChange={(e) => {
                setPriceInr(e.target.value)
              }}
              placeholder="e.g., 8500000"
              hasError={Boolean(fieldErrors.price_inr)}
              aria-invalid={Boolean(fieldErrors.price_inr)}
              data-testid="prop-price-input"
            />
            {fieldErrors.price_inr ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.price_inr}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-area">Area (sq.ft.) *</Label>
            <Input
              id="prop-area"
              type="number"
              min="1"
              step="any"
              inputMode="decimal"
              value={areaSqft}
              onChange={(e) => {
                setAreaSqft(e.target.value)
              }}
              placeholder="e.g., 1680"
              hasError={Boolean(fieldErrors.area_sqft)}
              aria-invalid={Boolean(fieldErrors.area_sqft)}
              data-testid="prop-area-input"
            />
            {fieldErrors.area_sqft ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.area_sqft}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Specifications & Location */}
      <Card>
        <CardHeader>
          <CardTitle>Specifications & Location</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-2">
              <Label htmlFor="prop-bedrooms">
                Bedrooms {category === 'residential' ? '' : '(optional)'}
              </Label>
              <Input
                id="prop-bedrooms"
                type="number"
                min="0"
                step="1"
                value={bedrooms}
                onChange={(e) => {
                  setBedrooms(e.target.value)
                }}
                placeholder="3"
                hasError={Boolean(fieldErrors.bedrooms)}
                data-testid="prop-bedrooms-input"
              />
              {fieldErrors.bedrooms ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors.bedrooms}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-bathrooms">Bathrooms</Label>
              <Input
                id="prop-bathrooms"
                type="number"
                min="0"
                step="1"
                value={bathrooms}
                onChange={(e) => {
                  setBathrooms(e.target.value)
                }}
                placeholder="3"
                hasError={Boolean(fieldErrors.bathrooms)}
                data-testid="prop-bathrooms-input"
              />
              {fieldErrors.bathrooms ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors.bathrooms}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-floor">Floor Number</Label>
              <Input
                id="prop-floor"
                type="number"
                step="1"
                value={floorNumber}
                onChange={(e) => {
                  setFloorNumber(e.target.value)
                }}
                placeholder="6"
                hasError={Boolean(fieldErrors.floor_number)}
                data-testid="prop-floor-input"
              />
              {fieldErrors.floor_number ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors.floor_number}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-total-floors">Total Floors</Label>
              <Input
                id="prop-total-floors"
                type="number"
                min="0"
                step="1"
                value={totalFloors}
                onChange={(e) => {
                  setTotalFloors(e.target.value)
                }}
                placeholder="14"
                hasError={Boolean(fieldErrors.total_floors)}
                data-testid="prop-total-floors-input"
              />
              {fieldErrors.total_floors ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors.total_floors}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-facing">Facing</Label>
              <Select
                id="prop-facing"
                value={facing}
                onChange={(e) => {
                  setFacing(e.target.value)
                }}
                data-testid="prop-facing-select"
              >
                <option value="">Not specified</option>
                {FACING_OPTIONS.map((dir) => (
                  <option key={dir} value={dir}>
                    {dir}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-sector">Sector / Location *</Label>
            <Input
              id="prop-sector"
              value={sectorLocation}
              onChange={(e) => {
                setSectorLocation(e.target.value)
              }}
              placeholder="e.g., Alpha-1"
              hasError={Boolean(fieldErrors.sector_location)}
              aria-invalid={Boolean(fieldErrors.sector_location)}
              data-testid="prop-sector-input"
            />
            <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Greater Noida sector quick picks">
              {GREATER_NOIDA_SECTORS.map((sector) => {
                const active = sectorLocation === sector
                return (
                  <button
                    key={sector}
                    type="button"
                    onClick={() => {
                      setSectorLocation(sector)
                    }}
                    className={
                      active
                        ? 'min-h-[36px] cursor-pointer rounded-full border border-accent-solid bg-accent-solid px-3.5 text-xs font-semibold text-accent-solid-fg transition-colors'
                        : 'min-h-[36px] cursor-pointer rounded-full border border-border-strong bg-muted px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent-solid hover:text-accent-text'
                    }
                    data-testid={`sector-chip-${sector}`}
                  >
                    {sector}
                  </button>
                )
              })}
            </div>
            {fieldErrors.sector_location ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.sector_location}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-address">Full Address *</Label>
            <Input
              id="prop-address"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value)
              }}
              placeholder="Block C, Alpha-1, Greater Noida, Uttar Pradesh 201308"
              hasError={Boolean(fieldErrors.address)}
              aria-invalid={Boolean(fieldErrors.address)}
              data-testid="prop-address-input"
            />
            {fieldErrors.address ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.address}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-description">Description</Label>
            <Textarea
              id="prop-description"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
              }}
              placeholder="Describe natural lighting, metro proximity, parking, clear title status, and key highlights…"
              hasError={Boolean(fieldErrors.description)}
              data-testid="prop-description-input"
            />
            {fieldErrors.description ? (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          {/* Amenities Tag Selector */}
          <div className="space-y-3">
            <Label htmlFor="prop-custom-amenity">Amenities</Label>
            <div className="flex flex-wrap gap-2">
              {AMENITY_PRESETS.map((item) => {
                const selected = amenities.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      toggleAmenity(item)
                    }}
                    aria-pressed={selected}
                    className={
                      selected
                        ? 'min-h-[36px] cursor-pointer rounded-full border border-accent-solid bg-[var(--accent-tint)] px-3.5 text-xs font-semibold text-accent-text transition-colors'
                        : 'min-h-[36px] cursor-pointer rounded-full border border-border-subtle bg-surface px-3.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink'
                    }
                  >
                    {item}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                id="prop-custom-amenity"
                value={customAmenity}
                onChange={(e) => {
                  setCustomAmenity(e.target.value)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCustomAmenity()
                  }
                }}
                placeholder="Add custom amenity (e.g., Corner Balcony)"
              />
              <Button type="button" variant="outline" onClick={addCustomAmenity}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add</span>
              </Button>
            </div>
            {amenities.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {amenities.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-ink"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => {
                        toggleAmenity(tag)
                      }}
                      aria-label={`Remove amenity ${tag}`}
                      className="cursor-pointer rounded-full p-0.5 text-ink-muted hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Section 3: 3D Floor-Plate Configurator */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-accent-text">
            <Box className="h-5 w-5" aria-hidden="true" />
            <CardTitle>3D Floor-Plate Configurator</CardTitle>
          </div>
          <p className="text-sm text-ink-secondary">
            Powers the interactive 3D tower cutaway and floor selector on the public listing viewer.
          </p>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-[1fr_200px]">
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="prop-3d-tower-floors">Tower Floors *</Label>
              <Input
                id="prop-3d-tower-floors"
                type="number"
                min="1"
                max="80"
                step="1"
                value={towerFloors}
                onChange={(e) => {
                  setTowerFloors(e.target.value)
                }}
                hasError={Boolean(fieldErrors['three_d_config.tower_floors'])}
                data-testid="prop-3d-tower-floors"
              />
              {fieldErrors['three_d_config.tower_floors'] ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors['three_d_config.tower_floors']}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-3d-highlighted-floor">Highlighted Floor *</Label>
              <Input
                id="prop-3d-highlighted-floor"
                type="number"
                min="0"
                max="80"
                step="1"
                value={highlightedFloor}
                onChange={(e) => {
                  setHighlightedFloor(e.target.value)
                }}
                hasError={Boolean(fieldErrors['three_d_config.highlighted_floor'])}
                data-testid="prop-3d-highlighted-floor"
              />
              {fieldErrors['three_d_config.highlighted_floor'] ? (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  {fieldErrors['three_d_config.highlighted_floor']}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-3d-preset">Unit Layout Preset *</Label>
              <Select
                id="prop-3d-preset"
                value={unitLayoutPreset}
                onChange={(e) => {
                  setUnitLayoutPreset(e.target.value as UnitLayoutPreset)
                }}
                data-testid="prop-3d-preset"
              >
                {UNIT_LAYOUT_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Architectural stack preview */}
          <div
            aria-hidden="true"
            className="flex flex-col items-center justify-end rounded-xl border border-border-subtle bg-muted/60 p-4"
          >
            <div className="flex w-24 flex-col-reverse gap-1">
              {Array.from({ length: previewFloors }, (_, idx) => {
                const isActive = idx + 1 === Math.max(1, previewActiveIndex)
                return (
                  <div
                    key={idx}
                    className={
                      isActive
                        ? 'h-2 rounded-xs bg-copper shadow-xs'
                        : 'h-2 rounded-xs bg-navy/25 dark:bg-alabaster/25'
                    }
                  />
                )
              })}
            </div>
            <p className="mt-3 text-center text-[11px] font-semibold tracking-wide text-ink-muted uppercase">
              Floor {parsedHighlighted} / {parsedTowerFloors}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Form Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting} data-testid="property-form-submit">
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>
            {isSubmitting
              ? mode === 'create'
                ? 'Creating Property…'
                : 'Saving Changes…'
              : mode === 'create'
                ? 'Create Property & Continue to Media'
                : 'Save Changes'}
          </span>
        </Button>
      </div>
    </form>
  )
}
