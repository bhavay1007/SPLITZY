"use client"
import { Suspense } from "react"
import { Header } from "@/components/header"
import { HeroSection } from "@/components/hero-section"
import { AvailablePlans } from "@/components/available-plans"
import { HowItWorks } from "@/components/how-it-works"
import { SavingsCalculator } from "@/components/savings-calculator"
import { Testimonials } from "@/components/testimonials"
import { Footer } from "@/components/footer"
import { PaymentNotificationBanner } from "@/components/payment-notification-banner"

function HomePageContent() {
  return (
    <div className="min-h-screen bg-background">
      <PaymentNotificationBanner />
      <Header />
      <main>
        <HeroSection />
        <AvailablePlans />
        <HowItWorks />
        <SavingsCalculator />
        <Testimonials />
      </main>
      <Footer />
    </div>
  )
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background">
        <Header />
        <main>
          <HeroSection />
          <AvailablePlans />
          <HowItWorks />
          <SavingsCalculator />
          <Testimonials />
        </main>
        <Footer />
      </div>
    }>
      <HomePageContent />
    </Suspense>
  )
}
