'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Delete, Copy, Check } from 'lucide-react';

interface CalculatorModalProps {
  open: boolean;
  onClose: () => void;
}

export function CalculatorModal({ open, onClose }: CalculatorModalProps) {
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [copied, setCopied] = useState(false);

  const append = (val: string) => {
    setDisplay((prev) => {
      if (prev === '0' && val !== '.') return val;
      if (val === '.' && prev.includes('.')) return prev;
      return prev + val;
    });
  };

  const applyOp = (op: string) => {
    setExpression((prev) => `${prev}${display} ${op} `);
    setDisplay('0');
  };

  const clear = () => {
    setDisplay('0');
    setExpression('');
  };

  const backspace = () => {
    setDisplay((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
  };

  const evaluate = () => {
    try {
      const full = `${expression}${display}`
        .replace(/×/g, '*')
        .replace(/÷/g, '/');
      // Safe arithmetic evaluation (only digits, operators, spaces, parens, dot)
      if (!/^[0-9+\-*/().\s]+$/.test(full)) return;
      const result = Function(`"use strict"; return (${full})`)();
      if (typeof result === 'number' && Number.isFinite(result)) {
        setDisplay(String(Number(result.toFixed(6))));
        setExpression('');
      }
    } catch {
      setDisplay('Error');
      setExpression('');
    }
  };

  const copyResult = () => {
    navigator.clipboard?.writeText(display);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        append(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        append('.');
      } else if (e.key === '+') {
        e.preventDefault();
        applyOp('+');
      } else if (e.key === '-') {
        e.preventDefault();
        applyOp('-');
      } else if (e.key === '*') {
        e.preventDefault();
        applyOp('×');
      } else if (e.key === '/') {
        e.preventDefault();
        applyOp('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        setDisplay((prev) => String(Number(prev) / 100));
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        evaluate();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        clear();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  const buttons = [
    ['C', '⌫', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '='],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xs rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Quick Calculator</h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={copyResult}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)]"
              title="Copy result"
            >
              {copied ? (
                <Check className="h-4 w-4 text-[#16A36A]" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-app)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-4 rounded-xl bg-[#14251F] p-4 text-right text-white">
          <div className="min-h-[16px] text-xs text-[#A3E6BD]/70 truncate tabular-nums">
            {expression}
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums truncate">
            {display}
          </div>
        </div>

        <div className="space-y-2">
          {buttons.map((row, rIdx) => (
            <div key={rIdx} className="grid grid-cols-4 gap-2">
              {row.map((btn) => {
                const isEq = btn === '=';
                const isOp = ['÷', '×', '-', '+', '%'].includes(btn);
                const isClear = btn === 'C' || btn === '⌫';
                return (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => {
                      if (btn === 'C') clear();
                      else if (btn === '⌫') backspace();
                      else if (btn === '=') evaluate();
                      else if (btn === '%') {
                        setDisplay((prev) => String(Number(prev) / 100));
                      } else if (isOp) applyOp(btn);
                      else append(btn);
                    }}
                    className={`rounded-xl py-3 text-sm font-semibold transition-colors ${
                      btn === '0' ? 'col-span-2' : ''
                    } ${
                      isEq
                        ? 'bg-[#14251F] text-[#A3E6BD] hover:bg-[#244638]'
                        : isOp
                        ? 'bg-[#244638]/15 text-[#14251F] dark:text-[#A3E6BD] hover:bg-[#244638]/25'
                        : isClear
                        ? 'bg-[#DC5555]/10 text-[#DC5555] hover:bg-[#DC5555]/20'
                        : 'bg-[var(--bg-app)] hover:bg-[var(--border-color)]'
                    }`}
                  >
                    {btn === '⌫' ? <Delete className="h-4 w-4 mx-auto" /> : btn}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
