import { IntlTodayPage, todayMetadata } from "@/components/intl-saju/intl-pages";

// 오늘의 간지(한국 시간) 때문에 한 시간마다 새로 만든다
export const revalidate = 3600;
export const metadata = todayMetadata("en");

export default function Page() {
  return <IntlTodayPage lang="en" />;
}
