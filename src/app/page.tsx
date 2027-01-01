import { isGeminiConfigured } from "@/lib/gemini";
import { isStripeConfigured } from "@/lib/stripe";
import { ListingSnapApp } from "@/components/ListingSnapApp";

export default function HomePage() {
  // Pass only safe boolean feature flags — NEVER expose secrets to the client
  return (
    <ListingSnapApp
      initialCredits={0}
      initialEmail={null}
      stripeConfigured={isStripeConfigured()}
      geminiConfigured={isGeminiConfigured()}
    />
  );
}
