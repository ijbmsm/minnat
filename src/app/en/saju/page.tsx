import { IntlLandingPage, landingMetadata } from "@/components/intl-saju/intl-pages";

export const metadata = landingMetadata("en");

export default function Page() {
  return <IntlLandingPage lang="en" />;
}
