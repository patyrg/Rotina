'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Plus,
  Minus,
  Trash2,
  Pencil,
  SlidersHorizontal,
  BookOpen,
  Upload,
  Image as ImageIcon,
  FileText,
  StickyNote,
} from 'lucide-react';
import {
  Book,
  BookStatus,
  PlannerState,
  StudyFormat,
  StudyGoalConfig,
  StudyItem,
  StudyStatus,
} from '@/lib/types';
import {
  compressImageToBase64,
  countStudyLogsInMonth,
  countStudyLogsInWeek,
  countStudyLogsInYear,
  createId,
  formatShortDatePtBr,
  resolveAssetUrl,
  toLocalDateKey,
} from '@/lib/storage';
import ModalSheet from './ModalSheet';

interface StudiesBooksTabProps {
  state: PlannerState;
  today: Date;
  onUpdateStudyGoal: (goal: StudyGoalConfig) => void;
  onQuickLogStudyGoal: (dateKey: string) => void;
  onUndoLatestStudyGoalThisWeek: () => void;
  onAddStudySubject: (subject: string) => void;
  onSaveStudy: (item: StudyItem, countInWeeklyGoal?: boolean) => void;
  onCycleStudyStatus: (id: string) => void;
  onDeleteStudy: (id: string) => void;
  onSaveBook: (book: Book) => void;
  onDeleteBook: (id: string) => void;
  onOpenSettings: () => void;
}

const STUDY_FORMATS: StudyFormat[] = ['Livro', 'Artigo', 'Curso', 'Podcast'];

const STATUS_META: Record<
  StudyStatus,
  { label: string; className: string }
> = {
  'nao-iniciada': {
    label: 'Não iniciada',
    className:
      'bg-[#EAE4DA] text-[#5F5950] border-[#DBD3C6] hover:bg-[#E1D9CC] dark:bg-[#2D2F2B] dark:text-[#B5AFA5] dark:border-[#3D403A] dark:hover:bg-[#363934]',
  },
  'em-andamento': {
    label: 'Em andamento',
    className:
      'bg-[#B85D43]/14 text-[#93432C] border-[#B85D43]/30 hover:bg-[#B85D43]/22 dark:bg-[#CF765B]/20 dark:text-[#F0B7A4] dark:border-[#CF765B]/35',
  },
  concluido: {
    label: 'Concluído',
    className:
      'bg-[#3D4F3B]/14 text-[#2F402D] border-[#3D4F3B]/30 hover:bg-[#3D4F3B]/22 dark:bg-[#668062]/22 dark:text-[#CBE0C8] dark:border-[#668062]/35',
  },
};

const SUBJECT_PALETTE = [
  'bg-[#B85D43]/12 text-[#8E3F28] dark:bg-[#CF765B]/18 dark:text-[#EDB4A1]', // Terracota
  'bg-[#3D4F3B]/12 text-[#2E3F2C] dark:bg-[#668062]/20 dark:text-[#C5DAC1]', // Oliva
  'bg-[#9A7432]/14 text-[#73541E] dark:bg-[#C79E52]/18 dark:text-[#E5CA94]', // Ocre
  'bg-[#4A5D6E]/12 text-[#334555] dark:bg-[#7A94AB]/18 dark:text-[#C0D3E3]', // Ardósia
  'bg-[#7D535B]/12 text-[#5E3940] dark:bg-[#B07E87]/18 dark:text-[#DFBCC3]', // Argila rosada
  'bg-[#635948]/14 text-[#473F31] dark:bg-[#9C8F78]/18 dark:text-[#D6CCB9]', // Café areia
];

function getSubjectStyle(subject: string, allSubjects: string[]): string {
  const fixedMap: Record<string, string> = {
    'Estudos da Linguagem': SUBJECT_PALETTE[0],
    Circo: SUBJECT_PALETTE[1],
    Educação: SUBJECT_PALETTE[2],
    Tecnologias: SUBJECT_PALETTE[3],
  };
  if (fixedMap[subject]) return fixedMap[subject];
  const idx = Math.max(0, allSubjects.indexOf(subject));
  return SUBJECT_PALETTE[idx % SUBJECT_PALETTE.length];
}

function BookCover({ book }: { book: Book }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveAssetUrl(book.coverUrl);
  const showImage = Boolean(resolvedSrc) && !imgFailed;

  if (showImage) {
    return (
      <img
        src={resolvedSrc}
        alt={`Capa de ${book.title}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-between p-4 bg-gradient-to-br from-[#E7DFD2] via-[#DDD3C3] to-[#CFC3AF] dark:from-[#2E302B] dark:via-[#262824] dark:to-[#1F211E]">
      <div className="w-7 h-7 rounded-lg bg-[#3D4F3B]/15 dark:bg-[#EDE8DF]/10 flex items-center justify-center text-[#3D4F3B] dark:text-[#C5BFB5]">
        <BookOpen className="w-4 h-4" />
      </div>
      <div className="space-y-1">
        <p className="font-serif text-sm font-medium text-[#262422] dark:text-[#EDE8DF] leading-snug line-clamp-3">
          {book.title}
        </p>
        <p className="text-[11px] text-[#5F5950] dark:text-[#9E988E] truncate">
          {book.author}
        </p>
      </div>
    </div>
  );
}

export default function StudiesBooksTab({
  state,
  today,
  onUpdateStudyGoal,
  onQuickLogStudyGoal,
  onUndoLatestStudyGoalThisWeek,
  onAddStudySubject,
  onSaveStudy,
  onCycleStudyStatus,
  onDeleteStudy,
  onSaveBook,
  onDeleteBook,
  onOpenSettings,
}: StudiesBooksTabProps) {
  const todayKey = toLocalDateKey(today);

  // Weekly study goal editor state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTargetDraft, setGoalTargetDraft] = useState(String(state.studyGoal.weeklyTarget));
  const [goalLabelDraft, setGoalLabelDraft] = useState(state.studyGoal.label);

  // Subject filter & add subject state
  const [subjectFilter, setSubjectFilter] = useState<string>('Todos');
  const [addingSubject, setAddingSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');

  // Study catalog item modal state
  const [studyModalOpen, setStudyModalOpen] = useState(false);
  const [editingStudy, setEditingStudy] = useState<StudyItem | null>(null);
  const [studyTitle, setStudyTitle] = useState('');
  const [studyAuthor, setStudyAuthor] = useState('');
  const [studySubject, setStudySubject] = useState<string>(
    state.studySubjects[0] || 'Estudos da Linguagem'
  );
  const [studyFormat, setStudyFormat] = useState<StudyFormat>('Livro');
  const [studyStatus, setStudyStatus] = useState<StudyStatus>('nao-iniciada');
  const [studyNotes, setStudyNotes] = useState('');
  const [countInGoalDraft, setCountInGoalDraft] = useState(true);

  // Book modal state
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCoverUrl, setBookCoverUrl] = useState('');
  const [bookStatus, setBookStatus] = useState<BookStatus>('quero-ler');
  const [bookTakeaways, setBookTakeaways] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Takeaways modal for free reading shelf
  const [notesBook, setNotesBook] = useState<Book | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Weekly / Monthly / Annual study goal stats
  const weekLogsCount = useMemo(
    () => countStudyLogsInWeek(state.studyGoalLogs, today),
    [state.studyGoalLogs, today]
  );
  const monthLogsCount = useMemo(
    () => countStudyLogsInMonth(state.studyGoalLogs, today),
    [state.studyGoalLogs, today]
  );
  const yearLogsCount = useMemo(
    () => countStudyLogsInYear(state.studyGoalLogs, today),
    [state.studyGoalLogs, today]
  );
  const goalProgress = Math.min(
    100,
    Math.round((weekLogsCount / Math.max(1, state.studyGoal.weeklyTarget)) * 100)
  );

  // Filtered studies sorted gently: Em andamento -> Não iniciada -> Concluído
  const filteredStudies = useMemo(() => {
    const statusWeight: Record<StudyStatus, number> = {
      'em-andamento': 0,
      'nao-iniciada': 1,
      concluido: 2,
    };
    const list =
      subjectFilter === 'Todos'
        ? state.studies
        : state.studies.filter((s) => s.subject === subjectFilter);
    return [...list].sort((a, b) => statusWeight[a.status] - statusWeight[b.status]);
  }, [state.studies, subjectFilter]);

  const wantToReadBooks = useMemo(
    () => state.books.filter((b) => b.status === 'quero-ler'),
    [state.books]
  );
  const readBooks = useMemo(
    () => state.books.filter((b) => b.status === 'lido'),
    [state.books]
  );

  // Goal handlers
  const openGoalEditor = () => {
    setGoalTargetDraft(String(state.studyGoal.weeklyTarget));
    setGoalLabelDraft(state.studyGoal.label);
    setGoalModalOpen(true);
  };

  const handleSaveGoalConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(1, Math.min(30, parseInt(goalTargetDraft, 10) || 2));
    const label = goalLabelDraft.trim() || 'fichamentos';
    onUpdateStudyGoal({ weeklyTarget: target, label });
    setGoalModalOpen(false);
  };

  // Subject handler
  const handleAddSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSubjectName.trim();
    if (!cleaned) return;
    onAddStudySubject(cleaned);
    setSubjectFilter(cleaned);
    setNewSubjectName('');
    setAddingSubject(false);
  };

  // Study item handlers
  const openNewStudy = () => {
    setEditingStudy(null);
    setStudyTitle('');
    setStudyAuthor('');
    setStudySubject(
      subjectFilter !== 'Todos'
        ? subjectFilter
        : state.studySubjects[0] || 'Estudos da Linguagem'
    );
    setStudyFormat('Livro');
    setStudyStatus('nao-iniciada');
    setStudyNotes('');
    setCountInGoalDraft(true);
    setStudyModalOpen(true);
  };

  const openEditStudy = (item: StudyItem) => {
    setEditingStudy(item);
    setStudyTitle(item.title);
    setStudyAuthor(item.author);
    setStudySubject(item.subject || state.studySubjects[0] || 'Estudos da Linguagem');
    setStudyFormat(item.format);
    setStudyStatus(item.status);
    setStudyNotes(item.notes || '');
    setCountInGoalDraft(item.countedInGoal ?? true);
    setStudyModalOpen(true);
  };

  const handleSubmitStudy = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = studyTitle.trim();
    if (!cleanedTitle) return;

    const shouldCount = studyStatus === 'concluido' && countInGoalDraft;

    onSaveStudy(
      {
        id: editingStudy ? editingStudy.id : createId('stu'),
        title: cleanedTitle,
        author: studyAuthor.trim(),
        subject: studySubject,
        format: studyFormat,
        status: studyStatus,
        notes: studyNotes.trim(),
        countedInGoal:
          studyStatus === 'concluido'
            ? editingStudy?.countedInGoal || shouldCount
            : false,
        completedAt:
          studyStatus === 'concluido'
            ? editingStudy?.completedAt || todayKey
            : undefined,
      },
      shouldCount
    );
    setStudyModalOpen(false);
  };

  // Book handlers (Free reading / literature shelf)
  const openNewBook = () => {
    setEditingBook(null);
    setBookTitle('');
    setBookAuthor('');
    setBookCoverUrl('');
    setBookStatus('quero-ler');
    setBookTakeaways('');
    setUploadError('');
    setBookModalOpen(true);
  };

  const openEditBook = (book: Book) => {
    setEditingBook(book);
    setBookTitle(book.title);
    setBookAuthor(book.author);
    setBookCoverUrl(book.coverUrl || '');
    setBookStatus(book.status);
    setBookTakeaways(book.takeaways || '');
    setUploadError('');
    setBookModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingCover(true);
    try {
      const base64 = await compressImageToBase64(file, 480, 0.74);
      setBookCoverUrl(base64);
    } catch {
      setUploadError('Não foi possível processar a imagem selecionada.');
    } finally {
      setUploadingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitBook = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = bookTitle.trim();
    if (!cleanedTitle) return;
    onSaveBook({
      id: editingBook ? editingBook.id : createId('book'),
      title: cleanedTitle,
      author: bookAuthor.trim() || 'Autor não informado',
      coverUrl: bookCoverUrl.trim() || undefined,
      status: bookStatus,
      takeaways: bookTakeaways.trim(),
      finishedAt:
        bookStatus === 'lido'
          ? editingBook?.finishedAt || todayKey
          : undefined,
    });
    setBookModalOpen(false);
  };

  const handleMarkAsRead = (book: Book) => {
    const updated: Book = {
      ...book,
      status: 'lido',
      finishedAt: book.finishedAt || todayKey,
    };
    onSaveBook(updated);
    setNotesBook(updated);
    setNotesDraft(updated.takeaways || '');
  };

  const handleOpenTakeaways = (book: Book) => {
    setNotesBook(book);
    setNotesDraft(book.takeaways || '');
  };

  const handleSaveTakeaways = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notesBook) return;
    onSaveBook({
      ...notesBook,
      takeaways: notesDraft.trim(),
    });
    setNotesBook(null);
  };

  const handleMoveBackToWantToRead = () => {
    if (!notesBook) return;
    onSaveBook({
      ...notesBook,
      status: 'quero-ler',
      takeaways: notesDraft.trim(),
      finishedAt: undefined,
    });
    setNotesBook(null);
  };

  return (
    <div className="space-y-9">
      {/* Clean Page Title without explanatory subtitle */}
      <header className="flex items-center justify-between gap-4 pt-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#262422] dark:text-[#EDE8DF]">
          Estudos
        </h1>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Configurações e backup"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:text-[#EDE8DF] dark:hover:bg-[#2A2C28] transition-colors shrink-0"
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </header>

      {/* TOPO — Meta Semanal de Estudos */}
      <section className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-[#262422] dark:text-[#EDE8DF]">
                Meta: {state.studyGoal.weeklyTarget} {state.studyGoal.label} por semana
              </p>
              <button
                type="button"
                onClick={openGoalEditor}
                aria-label="Configurar meta semanal"
                className="min-h-[34px] min-w-[34px] rounded-lg text-[#7A736A] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#989287] dark:hover:text-[#EDE8DF] dark:hover:bg-[#323430] flex items-center justify-center transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-[#6E685F] dark:text-[#A39D93] mt-0.5 tabular-nums">
              {monthLogsCount} no mês · {yearLogsCount} no ano
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-serif text-2xl font-medium text-[#262422] dark:text-[#EDE8DF] tabular-nums mr-1">
              {weekLogsCount}
              <span className="text-sm font-sans font-normal text-[#7A736A] dark:text-[#989287]">
                /{state.studyGoal.weeklyTarget}
              </span>
            </span>

            {weekLogsCount > 0 && (
              <button
                type="button"
                onClick={onUndoLatestStudyGoalThisWeek}
                aria-label="Remover último registro da semana"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DDD5C8] dark:border-[#3A3C37] text-[#6E685F] hover:text-[#262422] hover:bg-[#EDE8DF] dark:text-[#A39D93] dark:hover:bg-[#2F312D] flex items-center justify-center transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onQuickLogStudyGoal(todayKey)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] dark:bg-[#5A7057] dark:hover:bg-[#4E634C] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar</span>
            </button>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[#EAE4DA] dark:bg-[#31332F] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#3D4F3B] dark:bg-[#6E8A6A] transition-all duration-300"
            style={{ width: `${goalProgress}%` }}
          />
        </div>
      </section>

      {/* CATÁLOGO DE ESTUDOS (estilo linhas limpas do Notion + filtros por Assunto) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
              Catálogo
            </h2>
            <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              {filteredStudies.length}
            </span>
          </div>

          <button
            type="button"
            onClick={openNewStudy}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] dark:bg-[#C76C52] dark:hover:bg-[#B45E45] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Novo material</span>
          </button>
        </div>

        {/* Filtros por Assunto configuráveis */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(['Todos', ...state.studySubjects] as const).map((subj) => {
            const active = subjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#262422] text-[#FAF8F4] dark:bg-[#EDE8DF] dark:text-[#1C1D1B]'
                    : 'bg-[#EAE4DA]/85 text-[#5D574F] hover:bg-[#E1D9CC] dark:bg-[#262824] dark:text-[#A8A298] dark:hover:bg-[#31332F]'
                }`}
              >
                {subj}
              </button>
            );
          })}

          {!addingSubject ? (
            <button
              type="button"
              onClick={() => setAddingSubject(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-dashed border-[#CFC7BA] dark:border-[#3E403B] text-xs font-medium text-[#6E685F] hover:text-[#262422] hover:border-[#B85D43] dark:text-[#9A948A] dark:hover:text-[#EDE8DF] flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assunto</span>
            </button>
          ) : (
            <form onSubmit={handleAddSubjectSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Novo assunto..."
                className="min-h-[38px] w-36 px-3 py-1 rounded-xl bg-[#FAF8F4] dark:bg-[#1B1C1A] border border-[#B85D43] text-xs text-[#262422] dark:text-[#EDE8DF] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[38px] px-3 py-1 rounded-xl bg-[#3D4F3B] text-[#FAF8F4] text-xs font-medium"
              >
                Criar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingSubject(false);
                  setNewSubjectName('');
                }}
                className="min-h-[38px] px-2 py-1 rounded-xl text-xs text-[#7A736A]"
              >
                Cancelar
              </button>
            </form>
          )}
        </div>

        {/* Clean Notion-style Rows */}
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] divide-y divide-[#EEE9E0] dark:divide-[#2E302C] overflow-hidden">
          {filteredStudies.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2">
              <p className="text-sm text-[#6E685F] dark:text-[#A39D93]">
                Nenhum material neste assunto.
              </p>
              <button
                type="button"
                onClick={openNewStudy}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B85D43] dark:text-[#DC846A] hover:bg-[#B85D43]/10 transition-colors"
              >
                Adicionar material
              </button>
            </div>
          ) : (
            filteredStudies.map((item) => {
              const statusInfo = STATUS_META[item.status];
              const subjectColor = getSubjectStyle(item.subject, state.studySubjects);

              return (
                <div
                  key={item.id}
                  onClick={() => openEditStudy(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditStudy(item);
                    }
                  }}
                  className="group flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5 min-h-[64px] hover:bg-[#F4EFE7]/75 dark:hover:bg-[#2A2C28]/75 transition-colors cursor-pointer"
                >
                  {/* a) Clickable Status Badge */}
                  <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCycleStudyStatus(item.id);
                      }}
                      title="Clique para alternar o status"
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </button>

                    {/* Mobile format label beside status */}
                    <span className="sm:hidden text-[11px] text-[#7A736A] dark:text-[#989287] font-medium">
                      {item.format}
                    </span>
                  </div>

                  {/* b) Title & Author/Institution */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`text-[15px] leading-snug truncate ${
                          item.status === 'concluido'
                            ? 'text-[#6E685F] dark:text-[#9E988E]'
                            : 'text-[#262422] dark:text-[#EDE8DF] font-medium'
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.notes && (
                        <StickyNote
                          className="w-3.5 h-3.5 text-[#8E877D] dark:text-[#847E74] shrink-0"
                          aria-label="Possui fichamento"
                        />
                      )}
                    </div>
                    {item.author && (
                      <p className="text-xs text-[#7A736A] dark:text-[#989287] truncate mt-0.5">
                        {item.author}
                      </p>
                    )}
                  </div>

                  {/* c) Colored Subject Tag + Discreet Format Label */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${subjectColor}`}
                    >
                      {item.subject}
                    </span>
                    <span className="hidden sm:inline text-xs text-[#7A736A] dark:text-[#989287] w-14 text-right whitespace-nowrap">
                      {item.format}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* SEÇÃO LEITURA (Estante visual separada para leitura livre / literatura) */}
      <section className="space-y-6 pt-4 border-t border-[#E5DFD4] dark:border-[#2E302C]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-serif text-xl font-medium text-[#262422] dark:text-[#EDE8DF]">
              Leitura
            </h2>
            <span className="text-xs text-[#6E685F] dark:text-[#A39D93] tabular-nums">
              {wantToReadBooks.length} na fila · {readBooks.length} lidos
            </span>
          </div>

          <button
            type="button"
            onClick={openNewBook}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] dark:bg-[#C76C52] dark:hover:bg-[#B45E45] text-[#FAF8F4] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar livro</span>
          </button>
        </div>

        {/* Subshelf 1: Quero ler / Sugestões */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#4A453F] dark:text-[#C5BFB5]">
            Quero ler / Sugestões{' '}
            <span className="font-normal text-[#7A736A] dark:text-[#8E887E] tabular-nums">
              · {wantToReadBooks.length}
            </span>
          </h3>

          {wantToReadBooks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D0C4] dark:border-[#363834] px-5 py-8 text-center">
              <p className="text-sm text-[#7A736A] dark:text-[#989287]">
                Nenhum livro na fila de leitura.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {wantToReadBooks.map((book) => (
                <article
                  key={book.id}
                  className="flex flex-col rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430] overflow-hidden"
                >
                  <div className="relative aspect-[3/4] w-full bg-[#EAE4DA] dark:bg-[#2A2C28] overflow-hidden">
                    <BookCover book={book} />
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditBook(book)}
                        aria-label={`Editar ${book.title}`}
                        className="w-8 h-8 rounded-lg bg-[#FAF8F4]/90 dark:bg-[#1E1F1D]/85 backdrop-blur-xs text-[#4A453F] dark:text-[#EDE8DF] flex items-center justify-center hover:bg-[#FAF8F4] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col flex-1 p-3.5 gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-serif text-[15px] font-medium text-[#262422] dark:text-[#EDE8DF] leading-snug line-clamp-2">
                        {book.title}
                      </h4>
                      <p className="text-xs text-[#7A736A] dark:text-[#989287] mt-1 truncate">
                        {book.author}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(book)}
                      className="min-h-[40px] w-full px-3 py-2 rounded-xl border border-[#3D4F3B]/30 dark:border-[#6E876A]/40 text-[#3D4F3B] dark:text-[#C5DAC1] hover:bg-[#3D4F3B] hover:text-[#FAF8F4] dark:hover:bg-[#5A7057] dark:hover:text-[#FAF8F4] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Marcar lido</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Subshelf 2: Lidos */}
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-semibold text-[#4A453F] dark:text-[#C5BFB5]">
            Lidos{' '}
            <span className="font-normal text-[#7A736A] dark:text-[#8E887E] tabular-nums">
              · {readBooks.length}
            </span>
          </h3>

          {readBooks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D0C4] dark:border-[#363834] px-5 py-8 text-center">
              <p className="text-sm text-[#7A736A] dark:text-[#989287]">
                Os livros lidos e suas anotações aparecerão aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {readBooks.map((book) => (
                <article
                  key={book.id}
                  className="flex gap-3.5 p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-[#232522] border border-[#E5DFD4] dark:border-[#323430]"
                >
                  <div className="w-20 sm:w-24 aspect-[3/4] rounded-xl overflow-hidden bg-[#EAE4DA] dark:bg-[#2A2C28] shrink-0">
                    <BookCover book={book} />
                  </div>

                  <div className="flex flex-col flex-1 min-w-0 justify-between gap-2">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-serif text-[15px] font-medium text-[#262422] dark:text-[#EDE8DF] leading-snug line-clamp-2">
                          {book.title}
                        </h4>
                        <button
                          type="button"
                          onClick={() => openEditBook(book)}
                          aria-label={`Editar ${book.title}`}
                          className="w-8 h-8 -mr-1.5 -mt-1.5 rounded-lg text-[#7A736A] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#989287] dark:hover:text-[#EDE8DF] dark:hover:bg-[#343632] flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[#7A736A] dark:text-[#989287] truncate mt-0.5">
                        {book.author}
                        {book.finishedAt ? ` · ${formatShortDatePtBr(book.finishedAt)}` : ''}
                      </p>

                      {book.takeaways ? (
                        <p className="text-xs text-[#4F4A43] dark:text-[#BDB7AD] leading-relaxed mt-2 line-clamp-3">
                          {book.takeaways}
                        </p>
                      ) : (
                        <p className="text-xs text-[#948D83] dark:text-[#7E786F] italic mt-2">
                          Sem anotações ainda.
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenTakeaways(book)}
                      className="min-h-[38px] self-start px-3 py-1.5 rounded-lg bg-[#EDE8DF] hover:bg-[#E2DBD0] dark:bg-[#2E302C] dark:hover:bg-[#373934] text-xs font-medium text-[#3D4F3B] dark:text-[#C5DAC1] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{book.takeaways ? 'Ler / editar nota' : 'Anotar o que ficou'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Weekly Study Goal Settings Modal */}
      <ModalSheet
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="Meta semanal de estudos"
      >
        <form onSubmit={handleSaveGoalConfig} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="study-goal-target"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Quantidade por semana
              </label>
              <input
                id="study-goal-target"
                type="number"
                min={1}
                max={30}
                required
                value={goalTargetDraft}
                onChange={(e) => setGoalTargetDraft(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm tabular-nums text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="study-goal-label"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Unidade
              </label>
              <input
                id="study-goal-label"
                type="text"
                required
                value={goalLabelDraft}
                onChange={(e) => setGoalLabelDraft(e.target.value)}
                placeholder="Ex: fichamentos, artigos, aulas"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] text-[#FAF8F4] text-sm font-medium transition-colors"
            >
              Salvar meta
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Study Material Create / Edit & Fichamento Modal */}
      <ModalSheet
        open={studyModalOpen}
        onClose={() => setStudyModalOpen(false)}
        title={editingStudy ? 'Material e fichamento' : 'Novo material de estudo'}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleSubmitStudy} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="study-title"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Título do material
              </label>
              <input
                id="study-title"
                type="text"
                required
                value={studyTitle}
                onChange={(e) => setStudyTitle(e.target.value)}
                placeholder="Ex: Semiótica da IA"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="study-author"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Autor / Instituição
              </label>
              <input
                id="study-author"
                type="text"
                value={studyAuthor}
                onChange={(e) => setStudyAuthor(e.target.value)}
                placeholder="Ex: Lucia Santaella & Kalynka Cruz"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Status
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['nao-iniciada', 'em-andamento', 'concluido'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStudyStatus(st)}
                  className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                    studyStatus === st
                      ? 'bg-[#3D4F3B] border-[#3D4F3B] text-[#FAF8F4] dark:bg-[#5A7057] dark:border-[#5A7057]'
                      : 'border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                  }`}
                >
                  {STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="study-subject"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                Assunto
              </label>
              <select
                id="study-subject"
                value={studySubject}
                onChange={(e) => setStudySubject(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
              >
                {state.studySubjects.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
                Formato
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {STUDY_FORMATS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setStudyFormat(fmt)}
                    className={`min-h-[44px] px-1.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      studyFormat === fmt
                        ? 'bg-[#B85D43] border-[#B85D43] text-[#FAF8F4] dark:bg-[#C76C52] dark:border-[#C76C52]'
                        : 'border-[#DDD5C8] dark:border-[#363834] text-[#5A544D] dark:text-[#B6B0A6]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="study-notes"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Fichamento / Anotações
            </label>
            <textarea
              id="study-notes"
              rows={5}
              value={studyNotes}
              onChange={(e) => setStudyNotes(e.target.value)}
              placeholder="Conceitos-chave, citações, páginas e reflexões..."
              className="w-full px-3.5 py-3 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] leading-relaxed focus:outline-none focus:border-[#B85D43] resize-y"
            />
          </div>

          {studyStatus === 'concluido' && (
            <label className="flex items-center gap-3 p-3 rounded-xl bg-[#3D4F3B]/8 dark:bg-[#668062]/14 border border-[#3D4F3B]/20 dark:border-[#668062]/25 cursor-pointer">
              <input
                type="checkbox"
                checked={editingStudy?.countedInGoal ? true : countInGoalDraft}
                disabled={Boolean(editingStudy?.countedInGoal)}
                onChange={(e) => setCountInGoalDraft(e.target.checked)}
                className="w-4 h-4 accent-[#3D4F3B] rounded"
              />
              <span className="text-xs text-[#2E3D2C] dark:text-[#D1E3CE]">
                {editingStudy?.countedInGoal
                  ? 'Já contabilizado na meta semanal'
                  : 'Contabilizar na meta semanal ao salvar'}
              </span>
            </label>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {editingStudy ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteStudy(editingStudy.id);
                  setStudyModalOpen(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#B85D43] hover:bg-[#B85D43]/10 flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStudyModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] text-[#FAF8F4] text-sm font-medium transition-colors"
              >
                {editingStudy ? 'Salvar' : 'Adicionar'}
              </button>
            </div>
          </div>
        </form>
      </ModalSheet>

      {/* Book Create/Edit Modal (Leitura livre) */}
      <ModalSheet
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={editingBook ? 'Editar livro' : 'Adicionar livro'}
      >
        <form onSubmit={handleSubmitBook} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="book-title"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Título
            </label>
            <input
              id="book-title"
              type="text"
              required
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Ex: Torto Arado"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="book-author"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              Autor(a)
            </label>
            <input
              id="book-author"
              type="text"
              value={bookAuthor}
              onChange={(e) => setBookAuthor(e.target.value)}
              placeholder="Ex: Itamar Vieira Junior"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Capa do livro (opcional)
            </span>
            <div className="flex items-center gap-3">
              <div className="w-16 aspect-[3/4] rounded-xl overflow-hidden bg-[#EAE4DA] dark:bg-[#2A2C28] border border-[#DDD5C8] dark:border-[#363834] shrink-0 flex items-center justify-center">
                {bookCoverUrl ? (
                  <img
                    src={bookCoverUrl}
                    alt="Prévia da capa"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-[#9A9389]" />
                )}
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingCover}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4CCC0] dark:border-[#3E403B] text-xs font-medium text-[#262422] dark:text-[#EDE8DF] hover:bg-[#EDE8DF] dark:hover:bg-[#2F312D] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCover ? 'Salvando...' : 'Subir imagem'}</span>
                  </button>
                  {bookCoverUrl && (
                    <button
                      type="button"
                      onClick={() => setBookCoverUrl('')}
                      className="min-h-[40px] px-2.5 py-2 rounded-xl text-xs text-[#7A736A] hover:text-[#B85D43]"
                    >
                      Remover
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={bookCoverUrl.startsWith('data:') ? '' : bookCoverUrl}
                  onChange={(e) => setBookCoverUrl(e.target.value)}
                  placeholder="Ou cole a URL da capa (https://...)"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-xs text-[#262422] dark:text-[#EDE8DF] placeholder:text-[#979086] focus:outline-none focus:border-[#B85D43]"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                {uploadError && (
                  <p className="text-xs text-[#B85D43] dark:text-[#DC846A]">{uploadError}</p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]">
              Prateleira
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EDE8DF] dark:bg-[#1B1C1A]">
              <button
                type="button"
                onClick={() => setBookStatus('quero-ler')}
                className={`min-h-[42px] rounded-lg text-xs font-medium transition-colors ${
                  bookStatus === 'quero-ler'
                    ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#2F312D] dark:text-[#EDE8DF]'
                    : 'text-[#6E685F] dark:text-[#9E988E]'
                }`}
              >
                Quero ler / Sugestão
              </button>
              <button
                type="button"
                onClick={() => setBookStatus('lido')}
                className={`min-h-[42px] rounded-lg text-xs font-medium transition-colors ${
                  bookStatus === 'lido'
                    ? 'bg-[#FAF8F4] text-[#262422] shadow-2xs dark:bg-[#2F312D] dark:text-[#EDE8DF]'
                    : 'text-[#6E685F] dark:text-[#9E988E]'
                }`}
              >
                Lido
              </button>
            </div>
          </div>

          {bookStatus === 'lido' && (
            <div className="space-y-1.5">
              <label
                htmlFor="book-takeaways"
                className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
              >
                O que ficou da leitura
              </label>
              <textarea
                id="book-takeaways"
                rows={4}
                value={bookTakeaways}
                onChange={(e) => setBookTakeaways(e.target.value)}
                placeholder="Impressões, trechos marcantes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] focus:outline-none focus:border-[#B85D43] resize-y"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {editingBook ? (
              <button
                type="button"
                onClick={() => {
                  onDeleteBook(editingBook.id);
                  setBookModalOpen(false);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#B85D43] hover:bg-[#B85D43]/10 flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir livro</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B85D43] hover:bg-[#A14E37] text-[#FAF8F4] text-sm font-medium transition-colors"
              >
                {editingBook ? 'Salvar' : 'Adicionar'}
              </button>
            </div>
          </div>
        </form>
      </ModalSheet>

      {/* Takeaways Modal */}
      <ModalSheet
        open={Boolean(notesBook)}
        onClose={() => setNotesBook(null)}
        title={notesBook?.title || 'O que ficou da leitura'}
        subtitle={notesBook ? notesBook.author : undefined}
      >
        <form onSubmit={handleSaveTakeaways} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="takeaways-field"
              className="block text-xs font-medium text-[#5A544D] dark:text-[#B6B0A6]"
            >
              O que ficou da leitura
            </label>
            <textarea
              id="takeaways-field"
              rows={5}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Anote impressões ou trechos marcantes..."
              className="w-full px-3.5 py-3 rounded-xl bg-[#F3EFE8] dark:bg-[#1B1C1A] border border-[#DDD5C8] dark:border-[#363834] text-sm text-[#262422] dark:text-[#EDE8DF] leading-relaxed focus:outline-none focus:border-[#B85D43] resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleMoveBackToWantToRead}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-[#6E685F] hover:text-[#262422] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
            >
              Voltar para Quero ler
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNotesBook(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#6E685F] hover:bg-[#EAE4DA] dark:text-[#A39D93] dark:hover:bg-[#323430] transition-colors"
              >
                Fechar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3D4F3B] hover:bg-[#31402F] text-[#FAF8F4] text-sm font-medium transition-colors"
              >
                Salvar nota
              </button>
            </div>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
