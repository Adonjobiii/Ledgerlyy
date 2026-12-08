import React from 'react';

interface LedgerlyLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function LedgerlyLogo({
  variant = 'light',
  compact = false,
}: LedgerlyLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#19231E] dark:text-[#EEF3F0]';
  const subColor = variant === 'light' ? 'text-[#A3E6BD]/80' : 'text-[#78847D]';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#244638] ring-1 ring-[#A3E6BD]/30">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="4"
            width="18"
            height="16"
            rx="3"
            stroke="#A3E6BD"
            strokeWidth="2"
          />
          <path
            d="M7 9H13M7 13H11"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="16.5" cy="12" r="2.2" fill="#A3E6BD" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col gap-1 leading-tight">
          <span className={`text-[17px] font-semibold tracking-tight leading-none ${textColor}`}>
            Ledgerly
          </span>
          <span className={`text-[10px] font-medium tracking-wider leading-none ${subColor}`}>
            PERSONAL LEDGER
          </span>
        </div>
      )}
    </div>
  );
}
