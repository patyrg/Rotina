'use client';

import React, { useRef, useState } from 'react';
import { Download, Upload, Sun, Moon, RotateCcw, Check, AlertCircle } from 'lucide-react';
import ModalSheet from './ModalSheet';
import { PlannerState } from '@/lib/types';
import { toLocalDateKey, validateImportedBackup } from '@/lib/storage';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: PlannerState;
  onChangeTheme: (theme: 'light' | 'dark') => void;
  onImportState: (next: PlannerState) => void;
  onResetToSample: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  state,
  onChangeTheme,
  onImportState,
  onResetToSample,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    try {
      const json = JSON.stringify(state, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `caderno-backup-${toLocalDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Backup JSON exportado para o seu dispositivo.' });
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível gerar o arquivo de backup.' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validated = validateImportedBackup(parsed);
        if (!validated) {
          setFeedback({
            type: 'err',
            text: 'Arquivo inválido. Selecione um backup JSON exportado por este planner.',
          });
          return;
        }
        onImportState(validated);
        setFeedback({ type: 'ok', text: 'Backup restaurado com sucesso.' });
      } catch {
        setFeedback({
          type: 'err',
          text: 'Não foi possível ler o arquivo JSON selecionado.',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalSheet
      open={open}
      onClose={() => {
        setFeedback(null);
        setConfirmReset(false);
        onClose();
      }}
      title="Configurações e backup"
      subtitle="Seus dados ficam salvos localmente neste navegador."
    >
      <div className="space-y-6">
        {feedback && (
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-xl text-sm border ${
              feedback.type === 'ok'
                ? 'bg-[#3D4F3B]/10 border-[#3D4F3B]/25 text-[#2E3D2C] dark:bg-[#6E876A]/15 dark:border-[#6E876A]/30 dark:text-[#D5E3D2]'
                : 'bg-[#B85D43]/10 border-[#B85D43]/30 text-[#8B3E28] dark:bg-[#D1785E]/15 dark:border-[#D1785E]/30 dark:text-[#F2C7BA]'
            }`}
          >
            {feedback.type === 'ok' ? (
              <Check className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Theme switcher */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF]">
            Aparência
          </h3>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EDE8DF] dark:bg-[#1B1C1A]">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                state.theme === 'light'
                  ? 'bg-[#FAF8F4] text-[#262422] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#262422] dark:text-[#A39D93] dark:hover:text-[#EDE8DF]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Papel claro</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                state.theme === 'dark'
                  ? 'bg-[#2C2E2A] text-[#EDE8DF] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#262422] dark:text-[#A39D93] dark:hover:text-[#EDE8DF]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Chumbo suave</span>
            </button>
          </div>
        </section>

        {/* JSON Backup */}
        <section className="space-y-3 pt-4 border-t border-[#EAE4DA] dark:border-[#323430]">
          <div>
            <h3 className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF]">
              Backup em JSON
            </h3>
            <p className="text-xs text-[#6B655D] dark:text-[#A39D93] mt-0.5 leading-relaxed">
              Exporte uma cópia de segurança para guardar ou transferir seus hábitos, livros, receitas e mural entre dispositivos.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#3D4F3B] hover:bg-[#324230] dark:bg-[#5A7057] dark:hover:bg-[#4E634C] text-[#FAF8F4] text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Exportar JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8D0C4] dark:border-[#3E403B] bg-transparent hover:bg-[#EDE8DF] dark:hover:bg-[#2F312D] text-[#262422] dark:text-[#EDE8DF] text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Importar JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </section>

        {/* Reset */}
        <section className="pt-4 border-t border-[#EAE4DA] dark:border-[#323430]">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] px-3 py-2 -ml-3 rounded-xl text-xs font-medium text-[#7A736A] hover:text-[#B85D43] dark:text-[#9A948A] dark:hover:text-[#D9846B] flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar modelo inicial</span>
            </button>
          ) : (
            <div className="p-3.5 rounded-xl bg-[#EDE8DF]/70 dark:bg-[#1E1F1D] border border-[#DDD5C8] dark:border-[#363834] space-y-3">
              <p className="text-xs text-[#4A453F] dark:text-[#C5BFB5] leading-relaxed">
                Isso substitui os dados atuais pelos itens de exemplo. Recomendamos exportar um backup antes.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetToSample();
                    setConfirmReset(false);
                    setFeedback({ type: 'ok', text: 'Modelo inicial restaurado.' });
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#B85D43] hover:bg-[#A04E37] text-[#FAF8F4] text-xs font-medium transition-colors whitespace-nowrap"
                >
                  Confirmar restauração
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium text-[#6B655D] hover:bg-[#E2DBD0] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </ModalSheet>
  );
}
