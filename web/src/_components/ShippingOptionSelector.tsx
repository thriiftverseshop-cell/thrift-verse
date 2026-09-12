'use client'

import type { ActiveFreeDeliveryCampaign } from '@/actions/free-delivery'
import { freeDeliveryApplies } from '@/lib/free-delivery'
import { Check, Home, Store } from 'lucide-react'
import { useState } from 'react'

export type ShippingOption = 'home' | 'branch' | null

interface ShippingOptionSelectorProps {
  selectedOption: ShippingOption
  onOptionChange: (option: ShippingOption) => void
  currency?: string
  /**
   * The running free-delivery campaign, when there is one. Passed in rather
   * than fetched here so the fee shown on these cards and the fee used in the
   * order total come from the same lookup.
   */
  freeDeliveryCampaign?: ActiveFreeDeliveryCampaign | null
  /**
   * Item subtotal, needed because a campaign can carry a minimum order — the
   * same method can be free or not depending on basket size.
   */
  itemsSubtotal?: number
}

const SHIPPING_FEES = {
  home: 170,
  branch: 120,
}

export function getShippingFee(option: ShippingOption): number {
  if (!option) return 0
  return SHIPPING_FEES[option]
}

export default function ShippingOptionSelector({
  selectedOption,
  onOptionChange,
  currency = 'NPR',
  freeDeliveryCampaign = null,
  itemsSubtotal = 0,
}: ShippingOptionSelectorProps) {
  const [hoveredOption, setHoveredOption] = useState<ShippingOption>(null)

  // Resolved per method, not for the current selection: a campaign that covers
  // only branch pickup should be visible as a reason to choose branch pickup.
  const shippingOptions = [
    {
      id: 'home' as const,
      name: 'Home Delivery',
      description: 'Delivered to your doorstep',
      fee: SHIPPING_FEES.home,
      isFree: freeDeliveryApplies(freeDeliveryCampaign, 'home', itemsSubtotal),
      icon: <Home className="h-6 w-6" strokeWidth={2.5} />,
      color: '#3b82f6',
    },
    {
      id: 'branch' as const,
      name: 'Branch Pickup',
      description: 'Collect from our branch',
      fee: SHIPPING_FEES.branch,
      isFree: freeDeliveryApplies(freeDeliveryCampaign, 'branch', itemsSubtotal),
      icon: <Store className="h-6 w-6" strokeWidth={2.5} />,
      color: '#10b981',
    },
  ]

  const selected = shippingOptions.find((o) => o.id === selectedOption)

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-heading text-lg font-semibold text-primary flex items-center gap-2">
          Delivery Method
          <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-600 border border-red-500/20">
            Required
          </span>
        </h3>
        <p className="mt-1 text-sm text-primary/70 font-medium">
          Please select one of the options below
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {shippingOptions.map((option) => {
          const isSelected = selectedOption === option.id
          const isHovered = hoveredOption === option.id

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onOptionChange(option.id)}
              onMouseEnter={() => setHoveredOption(option.id)}
              onMouseLeave={() => setHoveredOption(null)}
              className={`
                relative flex items-start gap-4 rounded-2xl border-2 p-5 text-left transition-all cursor-pointer
                ${
                  isSelected
                    ? 'border-primary bg-primary/10 shadow-lg scale-[1.02] ring-2 ring-primary/20'
                    : 'border-border bg-surface shadow-md hover:border-primary hover:bg-primary/5 hover:shadow-xl hover:scale-[1.01]'
                }
              `}
            >
              {/* Icon */}
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-all ${
                  isSelected ? 'scale-110' : ''
                }`}
                style={{ backgroundColor: `${option.color}20` }}
              >
                <div style={{ color: option.color }}>{option.icon}</div>
              </div>

              {/* Content */}
              <div className="flex-1">
                <h4 className={`font-semibold ${isSelected ? 'text-primary text-lg' : 'text-primary'}`}>
                  {option.name}
                </h4>
                <p className="text-sm text-primary/60">{option.description}</p>
                {option.isFree ? (
                  /* The struck-through fee stays: a bare "FREE" hides how much
                     the buyer is saving, which is the point of the campaign. */
                  <p className="mt-2 flex items-center gap-2 text-base font-bold">
                    <span className="text-primary/40 font-normal line-through">
                      {currency} {option.fee.toFixed(2)}
                    </span>
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
                      FREE
                    </span>
                  </p>
                ) : (
                  <p className="mt-2 font-bold text-base" style={{ color: option.color }}>
                    {currency} {option.fee.toFixed(2)}
                  </p>
                )}
              </div>

              {/* Rounded Checkbox - Always Visible */}
              <div className="absolute right-4 top-4">
                <div
                  className={`
                    flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all
                    ${
                      isSelected
                        ? 'border-primary bg-primary shadow-lg'
                        : 'border-border bg-background'
                    }
                  `}
                >
                  {isSelected && (
                    <Check className="h-4 w-4 text-white" strokeWidth={3} />
                  )}
                </div>
              </div>

              {/* Hover Effect Border */}
              {(isHovered || isSelected) && (
                <div
                  className="absolute inset-0 rounded-2xl opacity-10 pointer-events-none"
                  style={{
                    background: `linear-gradient(135deg, ${option.color}20 0%, ${option.color}05 100%)`,
                  }}
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Info Note */}
      {selected && (
        <div className="rounded-xl bg-secondary/5 p-4">
          <p className="text-sm text-primary/70">
            {selected.id === 'home' ? (
              <>
                Your order will be <span className="font-semibold">delivered to your address</span>.{' '}
              </>
            ) : (
              <>
                You can <span className="font-semibold">collect your order from our branch</span>.{' '}
              </>
            )}
            {selected.isFree ? (
              <>
                Shipping fee:{' '}
                <span className="font-semibold text-emerald-600">
                  FREE — covered by ThriftVerse
                </span>{' '}
                (saves {currency} {selected.fee.toFixed(2)})
              </>
            ) : (
              <>
                Shipping fee:{' '}
                <span className="font-semibold">
                  {currency} {selected.fee.toFixed(2)}
                </span>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  )
}
