/**
 * Full-page loading screen.
 *
 * Markup and classes intentionally match the inline splash in index.html
 * (styles: .lb-splash* in src/index.css, mirrored inline there) so the
 * pre-JS splash hands off to this screen with no visual jump.
 */
export function LoadingScreen() {
  return (
    <div className="lb-splash" role="status" aria-label="読み込み中">
      <img
        className="lb-splash-logo"
        src="/lb-logo.png?v=lb3"
        alt=""
        width={88}
        height={88}
      />
      <div className="lb-splash-wordmark">LifeBridge</div>
      <div className="lb-splash-tagline">人生の転機に寄り添うAIパートナー</div>
      <div className="lb-splash-bar" aria-hidden="true">
        <div className="lb-splash-bar-fill" />
      </div>
      <div className="lb-splash-status" aria-hidden="true">
        読み込み中
        <span className="lb-splash-dot">.</span>
        <span className="lb-splash-dot">.</span>
        <span className="lb-splash-dot">.</span>
      </div>
    </div>
  );
}
