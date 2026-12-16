export function isPhone(device: Navigator & { userAgentData?: { mobile: boolean } }) {
  const ua = device.userAgent;
  // iPadOS can present a desktop Safari UA or one containing "Mobile".
  if (/iPad|Tablet|PlayBook|Kindle|Silk\//i.test(ua) ||
      (device.platform === 'MacIntel' && device.maxTouchPoints > 1)) return false;
  return device.userAgentData?.mobile === true || /iPhone|iPod|Windows Phone|Mobile|Mobi\b/i.test(ua);
}

export function MobileNotice() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#101116] px-6 py-10 text-center text-[#f7f3ec]"
      style={{backgroundImage:'radial-gradient(ellipse at 50% 0%, #43342377, transparent 65%)'}}>
      <section className="w-full max-w-sm">
        <img className="mx-auto mb-10 w-40" src="/MiniReel-Gold-Logo.svg" alt="MiniReel" />
        <h1 className="text-xl font-semibold">移动端请使用客户端观看</h1>
        <p className="mt-3 text-sm leading-6 text-white/65">前往 MiniReel 官网下载客户端</p>
        <a href="https://xiaohons.xyz/" className="mt-8 inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#ecd29f] px-8 text-sm font-semibold text-[#231b11] active:opacity-80">
          前往客户端官网 <span aria-hidden="true">↗</span>
        </a>
      </section>
    </main>
  );
}
