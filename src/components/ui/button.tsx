import * as React from "react";
import Link from "next/link";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-transparent text-sm font-semibold tracking-[-0.005em] whitespace-nowrap select-none cursor-pointer transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(16,24,18,0.12),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-primary-hover hover:shadow-[0_6px_18px_-6px_rgba(39,83,56,0.45)]",
        premium:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(16,24,18,0.12),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-primary-hover hover:shadow-[0_8px_22px_-6px_rgba(39,83,56,0.5)]",
        accent:
          "bg-accent text-accent-foreground shadow-[0_1px_2px_rgba(16,24,18,0.12),inset_0_1px_0_rgba(255,255,255,0.14)] hover:brightness-105 hover:shadow-[0_6px_18px_-6px_rgba(92,75,194,0.4)]",
        secondary:
          "bg-secondary text-secondary-foreground border-border hover:bg-muted hover:border-border-strong",
        outline:
          "border-border bg-card text-foreground shadow-[0_1px_2px_rgba(16,24,18,0.03)] hover:bg-muted/80 hover:border-border-strong",
        ghost:
          "text-text-secondary hover:bg-muted hover:text-foreground",
        destructive:
          "bg-status-danger-bg text-status-danger-fg border-status-danger-fg/20 hover:bg-[#A63535] hover:text-white hover:border-[#A63535]",
        glass:
          "border-border bg-card/85 text-foreground backdrop-blur-md hover:bg-card hover:border-border-strong",
        link: "text-primary underline-offset-4 hover:underline h-auto px-0 py-0 rounded-md font-semibold active:scale-100",
      },
      size: {
        default: "min-h-11 px-4.5 py-2.5",
        sm: "min-h-9 px-3.5 py-1.5 text-xs",
        xs: "min-h-8 px-2.5 py-1 text-xs rounded-lg",
        lg: "min-h-12 px-6 py-3 text-sm",
        xl: "min-h-13 px-7 py-3.5 text-base",
        icon: "size-11 p-0",
        "icon-sm": "size-9 p-0",
        "icon-xs": "size-8 p-0 rounded-lg",
        "icon-lg": "size-12 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type BaseButtonProps = VariantProps<typeof buttonVariants> & {
  loading?: boolean;
  className?: string;
  children?: React.ReactNode;
};

type AnchorButtonProps = BaseButtonProps &
  Omit<React.ComponentProps<typeof Link>, "className" | "children"> & {
    href: string;
    disabled?: boolean;
  };

type NativeButtonProps = BaseButtonProps &
  Omit<ButtonPrimitive.Props, "className" | "children"> & {
    href?: undefined;
  };

export type ButtonProps = AnchorButtonProps | NativeButtonProps;

function Button(props: ButtonProps) {
  const {
    className,
    variant = "default",
    size = "default",
    loading = false,
    children,
    ...rest
  } = props;

  if (typeof props.href === "string") {
    const { href, disabled, ...linkRest } = rest as Omit<
      AnchorButtonProps,
      "className" | "variant" | "size" | "loading" | "children"
    >;
    if (disabled) {
      return (
        <span
          aria-disabled="true"
          className={cn(buttonVariants({ variant, size, className }), "pointer-events-none opacity-50")}
        >
          {children}
        </span>
      );
    }
    return (
      <Link
        href={href}
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        {...linkRest}
      >
        {children}
      </Link>
    );
  }

  const { disabled, type = "button", ...buttonRest } = rest as Omit<
    NativeButtonProps,
    "className" | "variant" | "size" | "loading" | "children"
  >;

  return (
    <ButtonPrimitive
      data-slot="button"
      type={type}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...buttonRest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
