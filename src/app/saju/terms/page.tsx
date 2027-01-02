import { Nav } from "@/components/nav";
import { pageMeta } from "@/lib/seo";
import { HANJI, HANJI_TYPE, HanjiChapter, HanjiDivider, HanjiNote, HanjiPage, HanjiPrice } from "@/components/saju-hanji";
import { BusinessFooter } from "@/components/saju-paywall";
import { soldProducts } from "@/lib/saju/paywall/catalog";

/**
 * 사주 유료 풀이 이용약관·환불 규정·개인정보 처리방침 (2026-12-22 초안, 2026-12-24 부터 판매 중 — 상품은 catalog.ts soldProducts).
 * 사업자 정보는 등록 뒤 환경변수로 채운다 (components/saju-paywall businessInfo) — 그 전에는 등록 준비 중 한 줄과 문의처만 나간다.
 * 아직은 검색에 내지 않는다.
 */
export const metadata = pageMeta({
  title: "사주 이용약관·환불 규정",
  description: "술자리 사주 유료 풀이의 이용약관, 환불 규정, 개인정보 처리방침을 담았어요.",
  path: "/saju/terms",
  kicker: "사주",
  noindex: true,
});

/** 조 하나 — 붓 자국 + 붉은 한자 표식 + 한글 이름. 약관은 읽는 글이라 편 안은 여백으로만 나눈다 */
function H({ id, mark, first = false, children }: { id?: string; mark: string; first?: boolean; children: string }) {
  return (
    <div id={id} style={{ marginTop: first ? 30 : HANJI.sectionPad, marginBottom: 16, scrollMarginTop: 80 }}>
      {!first && <HanjiDivider />}
      <HanjiChapter mark={mark} title={children} />
    </div>
  );
}
function P({ children }: { children: React.ReactNode }) {
  return <p style={{ ...HANJI_TYPE.body, margin: "0 0 12px" }}>{children}</p>;
}
function Ul({ children }: { children: React.ReactNode }) {
  return <ul style={{ margin: "0 0 12px", padding: 0, listStyle: "none", display: "grid", gap: 12 }}>{children}</ul>;
}
function Li({ children }: { children: React.ReactNode }) {
  return (
    <li style={{ ...HANJI_TYPE.body, display: "grid", gridTemplateColumns: "14px minmax(0, 1fr)" }}>
      <span aria-hidden style={{ color: HANJI.ink4 }}>·</span>
      <span>{children}</span>
    </li>
  );
}

export default function SajuTermsPage() {
  // 지금 파는 상품 (catalog.ts SOLD_READINGS 를 따른다)
  const items = soldProducts();
  return (
    <>
      <Nav />
      <HanjiPage kicker="約款" title="이용약관·환불 규정" sub="유료 풀이를 살 때 적용되는 약속과 환불 기준, 개인정보를 다루는 방법이에요.">
        <article>
          <HanjiNote>아래 풀이를 하나에 1,000원에 팔고 있어요. 계산 화면과 오늘의 사주는 무료예요.</HanjiNote>

          <H first mark="商品">무엇을 파나요</H>
          <P>생년월일로 계산한 사주 원국을 바탕으로 쓴 해석 글을 팔아요. 아래 상품마다 한 번만 결제하고, 정기 결제는 없어요.</P>
          <ul style={{ margin: "4px 0 16px", padding: 0, listStyle: "none", borderTop: `3px double ${HANJI.ruleStrong}`, borderBottom: `3px double ${HANJI.ruleStrong}` }}>
            {items.map((p, i) => (
              <li key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 4px", borderTop: i === 0 ? "none" : `1px solid ${HANJI.rule}` }}>
                <span style={{ ...HANJI_TYPE.strong, fontWeight: 700 }}>{p.name}</span>
                <HanjiPrice price={p.price} />
              </li>
            ))}
          </ul>
          <P>오늘의 사주, 만세력, 오행·대운 표, 풀이마다 앞부분 미리보기는 무료예요.</P>

          <H mark="性格">사주 풀이의 성격</H>
          <P>사주 풀이는 나를 돌아보는 참고용 해석이에요. 앞일을 정해서 말하지 않고, 건강·법률·투자·진로 결정을 대신하지 않아요. 중요한 결정은 전문가와 상의해 주세요.</P>

          <H mark="期間">이용 기간</H>
          <P>한 번 결제한 풀이는 같은 생년월일(궁합은 같은 두 사람)로 계속 다시 볼 수 있어요. 해석 문장을 새로 받아도 다시 결제하지 않아요.</P>

          <H id="refund" mark="還拂">환불 규정</H>
          <Ul>
            <Li>결제한 뒤 풀이를 열지 않았다면 7일 안에 전액 환불해 드려요.</Li>
            <Li>풀이를 연 뒤에는 디지털 콘텐츠를 이미 받은 것이라 단순 변심으로는 환불이 어려워요(전자상거래법 제17조 제2항 제5호). 결제 화면에서 이 내용을 미리 알려 드려요.</Li>
            <Li>결제했는데 풀이가 나오지 않거나, 다른 생년월일로 나오는 등 잘못 나왔다면 전액 환불해 드려요.</Li>
            <Li>환불은 결제한 수단으로 돌려드리고, 카드사 사정에 따라 3~7영업일 걸릴 수 있어요.</Li>
          </Ul>

          <H mark="未成年">미성년자</H>
          <P>만 19세 미만이 법정대리인 동의 없이 결제했다면 본인이나 법정대리인이 취소할 수 있어요.</P>

          <H id="privacy" mark="個人情報">개인정보 처리방침</H>
          <Ul>
            <Li>받는 것: 생년월일·태어난 시각·성별, 적어 준 경우엔 이름과 고민도 받아요. 풀이를 쓰는 데만 써요.</Li>
            <Li>로그인하지 않고 산 새해 운세는 풀이마다 주소가 따로 있어요. 그 주소를 아는 사람은 풀이를 볼 수 있어요. 쓰는 데 필요한 생년월일은 풀이를 다 쓰면 지우고, 다 쓰지 못해도 30일 뒤에 지워요.</Li>
            <Li>로그인한 경우 풀이 기록이 계정에 저장되고, 마이페이지에서 지울 수 있어요. 이 기기에 기억한 생일은 화면에서 바로 지울 수 있어요.</Li>
            <Li>카드 번호 등 결제 정보는 결제대행사가 처리하고 저희는 저장하지 않아요. 저희는 주문 번호·상품·금액·결제 상태만 남겨요.</Li>
            <Li>어디서 막히는지 찾아 고치려고 이용 기록을 모아요. 이 기록에는 생년월일이나 이름을 넣지 않아요.</Li>
            <Li>
              이용 기록에는 Google Analytics와 Microsoft Clarity도 써요. Clarity는 누른 곳, 스크롤, 화면 이동을 기록하고, 저희는 이것을 화면으로 다시 보며 불편한 곳을 찾아요.
              사주 화면의 글자와 입력한 생일·이름·고민은 가린 채로 기록되고, 누른 위치는 보여요. 이 기록은 Google과 Microsoft가 각각 처리해요. 자세한 내용은{" "}
              <a href="https://policies.google.com/privacy?hl=ko" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Google 개인정보처리방침</a>과{" "}
              <a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Microsoft 개인정보처리방침</a>에 있어요.
            </Li>
            <Li>전자상거래법에 따라 계약·결제 기록은 5년, 소비자 불만 처리 기록은 3년 보관해요.</Li>
          </Ul>

          <H mark="事業者">사업자 정보</H>
          <BusinessFooter />
        </article>
      </HanjiPage>
    </>
  );
}
