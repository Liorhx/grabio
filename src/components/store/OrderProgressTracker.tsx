import { Check, MapPin, Truck } from "lucide-react";
import type { OrderStatus } from "@/types";

function getProgressStep(status: OrderStatus): number {
  switch (status) {
    case "Delivered":
      return 4;
    case "Shipped":
    case "Out for Delivery":
      return 3;
    case "Confirmed":
    case "Processing":
    case "Submitted to Supplier":
      return 2;
    default:
      return 1;
  }
}

const STEPS = [
  { step: 1, label: "Ordered", Icon: Check },
  { step: 2, label: "Confirmed", Icon: Check },
  { step: 3, label: "In Transit", Icon: Truck },
  { step: 4, label: "Delivered", Icon: MapPin },
] as const;

export function OrderProgressTracker({ status }: { status: OrderStatus }) {
  if (
    status === "Cancelled" ||
    status === "Returned" ||
    status === "Refunded"
  ) {
    return null;
  }

  const currentStep = getProgressStep(status);
  const progressPercent = ((currentStep - 1) / (STEPS.length - 1)) * 75;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-6 sm:px-8">
      <div className="relative grid grid-cols-4">
        {/* Continuous background connector line between step centers (12.5% to 87.5%) */}
        <div
          aria-hidden="true"
          className="absolute top-4 left-[12.5%] right-[12.5%] h-[1.5px] bg-slate-200"
        />
        {/* Active emerald progress segment */}
        {currentStep > 1 && (
          <div
            aria-hidden="true"
            style={{ width: `${progressPercent}%` }}
            className="absolute top-4 left-[12.5%] h-[1.5px] bg-emerald-600 transition-all duration-300"
          />
        )}

        {STEPS.map(({ step, label, Icon }) => {
          const isCompletedOrActive = currentStep >= step;
          return (
            <div
              key={step}
              className="relative z-10 flex flex-col items-center gap-2 text-center"
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full bg-white transition-colors ${
                  isCompletedOrActive
                    ? "border-2 border-emerald-600 text-emerald-600"
                    : "border border-slate-200 text-slate-300"
                }`}
              >
                <Icon className="h-4 w-4 stroke-[2.2]" />
              </div>
              <span
                className={`text-xs sm:text-sm ${
                  isCompletedOrActive
                    ? "font-semibold text-slate-900"
                    : "font-medium text-slate-400"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
