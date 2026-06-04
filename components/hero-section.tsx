"use client"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ArrowRight, Shield, Users, DollarSign, Sparkles, Zap, Star } from "lucide-react"

export function HeroSection() {
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <section className="relative py-12 md:py-24 px-4 overflow-hidden min-h-screen flex items-center">
      {/* Enhanced Animated Background Gradient - Blue-Teal-Emerald Theme */}
      <div className="absolute inset-0 bg-gradient-to-br from-sky-50 via-cyan-50 to-emerald-50 dark:from-sky-950/20 dark:via-cyan-950/20 dark:to-emerald-950/20" />
      <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]" />
      
      {/* Enhanced Floating Elements with Glassmorphism */}
      <div className="absolute top-20 left-4 md:left-10 w-48 md:w-72 h-48 md:h-72 bg-gradient-to-br from-sky-400/30 to-cyan-400/30 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob glass" />
      <div className="absolute top-40 right-4 md:right-10 w-48 md:w-72 h-48 md:h-72 bg-gradient-to-br from-cyan-400/30 to-emerald-400/30 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000 glass" />
      <div className="absolute -bottom-8 left-1/2 w-48 md:w-72 h-48 md:h-72 bg-gradient-to-br from-emerald-400/30 to-teal-400/30 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-4000 glass" />
      
      {/* Additional floating elements for depth */}
      <div className="absolute top-1/4 right-1/4 w-24 md:w-32 h-24 md:h-32 bg-gradient-to-br from-blue-400/20 to-sky-400/20 rounded-full filter blur-lg opacity-30 float" />
      <div className="absolute bottom-1/4 left-1/4 w-20 md:w-24 h-20 md:h-24 bg-gradient-to-br from-emerald-400/20 to-green-400/20 rounded-full filter blur-lg opacity-30 float animation-delay-2000" />

      <div className="container mx-auto text-center relative z-10">
        <div className="max-w-5xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 md:px-4 py-2 mb-6 md:mb-8 rounded-full bg-gradient-to-r from-sky-500/10 to-cyan-500/10 border border-sky-200 dark:border-sky-800">
            <Sparkles className="w-4 h-4 text-sky-600" />
            <span className="text-xs md:text-sm font-medium bg-gradient-to-r from-sky-600 to-cyan-600 bg-clip-text text-transparent">
              Save up to 70% on subscriptions
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl lg:text-7xl font-extrabold mb-4 md:mb-6 leading-tight">
            <span className="bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-600 bg-clip-text text-transparent">
              Split Subscriptions,
            </span>
            <br />
            <span className="text-foreground">Save Together</span>
          </h1>
          
          <p className="text-lg md:text-xl lg:text-2xl text-muted-foreground mb-8 md:mb-10 max-w-3xl mx-auto leading-relaxed px-4">
            Join groups to unlock family plan pricing on <span className="font-semibold text-foreground">Netflix, Spotify, YouTube Premium</span> and more. 
            Pay only when your group is complete. 🚀
          </p>

          <div className="flex flex-col sm:flex-row gap-3 md:gap-4 justify-center mb-12 md:mb-16 px-4">
            <Button
              size="lg"
              className="bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white text-base md:text-lg px-8 md:px-10 py-4 md:py-6 rounded-full shadow-lg shadow-sky-500/50 hover-lift hover-glow pulse-glow transition-smooth group w-full sm:w-auto"
              onClick={() => scrollToSection("plans")}
            >
              Browse Plans
              <ArrowRight className="ml-2 h-4 md:h-5 w-4 md:w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button
              size="lg"
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-base md:text-lg px-8 md:px-10 py-4 md:py-6 rounded-full shadow-lg shadow-emerald-500/50 hover-lift hover-glow transition-smooth group w-full sm:w-auto"
              onClick={() => scrollToSection("how-it-works")}
            >
              <Zap className="mr-2 h-4 md:h-5 w-4 md:w-5 group-hover:rotate-12 transition-transform" />
              How It Works
            </Button>
          </div>

          <div className="grid md:grid-cols-3 gap-4 md:gap-6 max-w-4xl mx-auto px-4">
            <Card className="group p-6 md:p-8 text-center hover-lift transition-smooth card-modern dark:card-modern-dark border-sky-200/50 dark:border-sky-800/50">
              <div className="w-12 md:w-16 h-12 md:h-16 mx-auto mb-3 md:mb-4 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center transform group-hover:rotate-12 group-hover:scale-110 transition-bounce shadow-lg">
                <Shield className="h-6 md:h-8 w-6 md:w-8 text-white" />
              </div>
              <h3 className="font-bold text-base md:text-lg mb-2 md:mb-3 text-gradient-primary">100% Safe & Secure</h3>
              <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                Pay only when your group is complete. No advance payments required.
              </p>
            </Card>

            <Card className="group p-6 md:p-8 text-center hover-lift transition-smooth card-modern dark:card-modern-dark border-cyan-200/50 dark:border-cyan-800/50">
              <div className="w-12 md:w-16 h-12 md:h-16 mx-auto mb-3 md:mb-4 rounded-2xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center transform group-hover:rotate-12 group-hover:scale-110 transition-bounce shadow-lg">
                <Users className="h-6 md:h-8 w-6 md:w-8 text-white" />
              </div>
              <h3 className="font-bold text-base md:text-lg mb-2 md:mb-3 text-gradient-secondary">Easy Group Joining</h3>
              <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                Join existing groups instantly or create new ones. All users are equal.
              </p>
            </Card>

            <Card className="group p-6 md:p-8 text-center hover-lift transition-smooth card-modern dark:card-modern-dark border-emerald-200/50 dark:border-emerald-800/50">
              <div className="w-12 md:w-16 h-12 md:h-16 mx-auto mb-3 md:mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center transform group-hover:rotate-12 group-hover:scale-110 transition-bounce shadow-lg">
                <DollarSign className="h-6 md:h-8 w-6 md:w-8 text-white" />
              </div>
              <h3 className="font-bold text-base md:text-lg mb-2 md:mb-3 text-gradient-accent">Massive Savings</h3>
              <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                Save up to 70% on your favorite subscriptions every month.
              </p>
            </Card>
          </div>

          {/* Enhanced Trust Indicators */}
          <div className="mt-12 md:mt-16 flex flex-col sm:flex-row items-center justify-center gap-4 md:gap-8 flex-wrap px-4">
            <div className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-full glass hover-lift transition-smooth group">
              <Star className="w-4 md:w-5 h-4 md:h-5 text-yellow-500 fill-yellow-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs md:text-sm font-medium">Trusted by 10,000+ users</span>
            </div>
            <div className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-full glass hover-lift transition-smooth group">
              <Shield className="w-4 md:w-5 h-4 md:h-5 text-green-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs md:text-sm font-medium">100% Secure Payments</span>
            </div>
            <div className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-full glass hover-lift transition-smooth group">
              <Zap className="w-4 md:w-5 h-4 md:h-5 text-sky-500 group-hover:scale-110 transition-transform" />
              <span className="text-xs md:text-sm font-medium">Instant Group Matching</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
