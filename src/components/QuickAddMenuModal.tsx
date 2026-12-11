import { useEffect } from "react";
import {
  Activity,
  Camera,
  ChevronsLeft,
  Droplets,
  Heart,
  Scale,
  Search,
  SquarePen,
  Tag,
  Wrench,
  X,
} from "lucide-react";

interface QuickAddMenuModalProps {
  onSavedFoods: () => void;
  onDescribeMeal: () => void;
  onManualAdd: () => void;
  onScanLabel: () => void;
  onScanFood: () => void;
  onBrowseFoods: () => void;
  onQuickWater: () => void;
  onQuickWeight: () => void;
  onOpenActivity: () => void;
  onClose: () => void;
}

export function QuickAddMenuModal({
  onSavedFoods,
  onDescribeMeal,
  onManualAdd,
  onScanLabel,
  onScanFood,
  onBrowseFoods,
  onQuickWater,
  onQuickWeight,
  onOpenActivity,
  onClose,
}: QuickAddMenuModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const actions = [
    {
      label: "Saved",
      icon: Heart,
      featured: false,
      onClick: () => {
        onClose();
        onSavedFoods();
      },
    },
    {
      label: "Log a meal",
      icon: SquarePen,
      featured: false,
      onClick: () => {
        onClose();
        onDescribeMeal();
      },
    },
    {
      label: "Manual",
      icon: Wrench,
      featured: false,
      onClick: () => {
        onClose();
        onManualAdd();
      },
    },
    {
      label: "Scan Label",
      icon: Tag,
      featured: false,
      onClick: () => {
        onClose();
        onScanLabel();
      },
    },
    {
      label: "Scan Food",
      icon: Camera,
      featured: true,
      onClick: () => {
        onClose();
        onScanFood();
      },
    },
    {
      label: "Browse",
      icon: Search,
      featured: false,
      onClick: () => {
        onClose();
        onBrowseFoods();
      },
    },
    {
      label: "+250ml Water",
      icon: Droplets,
      featured: false,
      onClick: () => {
        onQuickWater();
        onClose();
      },
    },
    {
      label: "Weight",
      icon: Scale,
      featured: false,
      onClick: () => {
        onClose();
        onQuickWeight();
      },
    },
    {
      label: "Activity",
      icon: Activity,
      featured: false,
      onClick: () => {
        onClose();
        onOpenActivity();
      },
    },
  ];

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Bottom Sheet positioned right above the bottom navigation */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Add menu"
        className="fixed inset-x-0 bottom-[74px] lg:bottom-6 z-40 px-3 sm:px-4 pb-safe pointer-events-none"
      >
        <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-slate-200/80 shadow-2xl px-5 pt-3 pb-5 pointer-events-auto">
          {/* Drag Handle */}
          <div
            className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3"
            aria-hidden="true"
          />

          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-semibold text-emerald-700 tracking-wide">
                Add
              </p>
              <h2 className="text-xl font-bold font-display text-slate-900 leading-tight mt-0.5">
                Quick Add
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Quick Add menu"
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-full text-slate-500 hover:text-slate-700"
            >
              <span className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200/80 flex items-center justify-center transition-colors">
                <X className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* 3x3 Circular Icon Grid */}
          <div className="grid grid-cols-3 gap-x-3 gap-y-5">
            {actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="group min-h-[76px] flex flex-col items-center justify-start gap-2 focus:outline-none active:scale-[0.97] transition-transform"
                >
                  <span
                    className={`w-14 h-14 rounded-full border flex items-center justify-center transition-colors ${
                      item.featured
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700 group-hover:bg-emerald-600 group-hover:border-emerald-600 group-hover:text-white"
                        : "bg-slate-100 border-slate-200/80 text-slate-700 group-hover:bg-emerald-50 group-hover:border-emerald-200 group-hover:text-emerald-700"
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.9} />
                  </span>
                  <span className="text-xs font-medium text-slate-700 group-hover:text-slate-900 whitespace-nowrap tracking-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom AI Describe Meal Shortcut */}
          <div className="mt-5 pt-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDescribeMeal();
              }}
              className="min-h-[40px] px-4 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50/70 transition-colors"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
              <span>Describe meal with AI</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
