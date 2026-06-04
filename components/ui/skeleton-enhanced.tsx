import { cn } from "@/lib/utils"

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "card" | "text" | "avatar" | "button"
  animation?: "pulse" | "shimmer" | "wave"
}

export function SkeletonEnhanced({ 
  className, 
  variant = "default", 
  animation = "shimmer",
  ...props 
}: SkeletonProps) {
  const baseClasses = "animate-pulse bg-muted"
  
  const variantClasses = {
    default: "rounded-md",
    card: "rounded-xl p-6 space-y-4",
    text: "rounded h-4",
    avatar: "rounded-full",
    button: "rounded-lg h-10"
  }
  
  const animationClasses = {
    pulse: "animate-pulse",
    shimmer: "shimmer",
    wave: "animate-pulse"
  }

  return (
    <div
      className={cn(
        baseClasses,
        variantClasses[variant],
        animationClasses[animation],
        className
      )}
      {...props}
    />
  )
}

// Pre-built skeleton components for common use cases
export function SkeletonCard() {
  return (
    <div className="card-modern dark:card-modern-dark p-6 space-y-4">
      <div className="flex items-center space-x-4">
        <SkeletonEnhanced variant="avatar" className="h-12 w-12" />
        <div className="space-y-2">
          <SkeletonEnhanced variant="text" className="h-4 w-[200px]" />
          <SkeletonEnhanced variant="text" className="h-4 w-[160px]" />
        </div>
      </div>
      <SkeletonEnhanced variant="text" className="h-4 w-full" />
      <SkeletonEnhanced variant="text" className="h-4 w-3/4" />
    </div>
  )
}

export function SkeletonStats() {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card-modern dark:card-modern-dark p-6 space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonEnhanced variant="text" className="h-4 w-20" />
            <SkeletonEnhanced variant="avatar" className="h-8 w-8" />
          </div>
          <SkeletonEnhanced variant="text" className="h-8 w-16" />
          <SkeletonEnhanced variant="text" className="h-3 w-24" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonTable() {
  return (
    <div className="card-modern dark:card-modern-dark p-6 space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center space-x-4">
          <SkeletonEnhanced variant="avatar" className="h-10 w-10" />
          <div className="space-y-2 flex-1">
            <SkeletonEnhanced variant="text" className="h-4 w-32" />
            <SkeletonEnhanced variant="text" className="h-3 w-24" />
          </div>
          <SkeletonEnhanced variant="button" className="w-20" />
        </div>
      ))}
    </div>
  )
}

