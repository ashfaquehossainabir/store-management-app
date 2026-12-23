export function BrandMark() {
  return (
    <span className="brand-mark">
      <svg width="22" height="22" viewBox="130 70 252 340" fill="none" aria-hidden="true">
        <path
          d="M344 150C344 116 312 96 262 96C200 96 168 122 168 160C168 206 210 218 256 228C310 240 352 256 352 306C352 350 314 380 254 380C198 380 160 358 160 320"
          stroke="currentColor" strokeWidth="50" strokeLinecap="round" strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function Brand({ storeName, markOnly = false }) {
  return (
    <div className="brand">
      <BrandMark />
      {!markOnly && (
        <div className="brand-text">
          <div className="brand-name">StoreFlow</div>
          {storeName && <div className="brand-store truncate">{storeName}</div>}
        </div>
      )}
    </div>
  );
}
