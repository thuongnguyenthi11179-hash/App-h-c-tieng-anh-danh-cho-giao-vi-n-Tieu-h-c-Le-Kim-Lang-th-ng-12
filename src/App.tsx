import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CORE_PHRASES, getEmiRankTitle } from './data/phrases';
import type {
  AppBackupData,
  GeminiModelId,
  Phrase,
  PronunciationHistoryItem,
  SpeechRate,
  TabId,
} from './types';
import { calculateStreak, getTodayKey, storage } from './utils/storage';
import { checkServerAiStatus, getEffectiveGeminiApiKey } from './services/gemini';
import { playPopSound, playRewardSound, speakEnglish } from './utils/audio';
import { launchConfetti } from './utils/confetti';
import { Header } from './components/Header';
import { NavigationMenu } from './components/NavigationMenu';
import { PixelRobotMascot } from './components/PixelRobotMascot';
import { Toolkit } from './components/Toolkit';
import { AICoach } from './components/AICoach';
import { Games } from './components/Games';
import { Generator } from './components/Generator';
import { ProgressDashboard } from './components/ProgressDashboard';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { ClassroomPresenterModal } from './components/ClassroomPresenterModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('toolkit');
  const [speechRate, setSpeechRate] = useState<SpeechRate>(() =>
    storage.getSpeechRate()
  );

  // Cấu hình Model AI & API Key cá nhân (tự động dùng API chung của Trường khi không nhập key)
  const [apiKey, setApiKey] = useState<string>(() => getEffectiveGeminiApiKey());
  const [geminiModel, setGeminiModel] = useState<GeminiModelId>(() =>
    storage.getGeminiModel()
  );
  const [serverAiReady, setServerAiReady] = useState<boolean>(false);
  // KHÔNG tự mở Modal chặn màn hình — giáo viên vào học ngay không cần nhập API Key
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);

  const [savedIds, setSavedIds] = useState<string[]>(() => storage.getSavedIds());
  const [customPhrases, setCustomPhrases] = useState<Phrase[]>(() =>
    storage.getCustomPhrases()
  );
  const [stars, setStars] = useState<number>(() => storage.getStars());
  const [gameScore, setGameScore] = useState<number>(() => storage.getGameScore());
  const [masteredIds, setMasteredIds] = useState<string[]>(() =>
    storage.getMasteredIds()
  );
  const [rewardedMasteredIds, setRewardedMasteredIds] = useState<string[]>(() =>
    storage.getRewardedMasteredIds()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    storage.getSoundEnabled()
  );
  const [logoSrc, setLogoSrc] = useState<string | null>(() =>
    storage.getSchoolLogo()
  );
  const [pronunciationHistory, setPronunciationHistory] = useState<
    PronunciationHistoryItem[]
  >(() => storage.getPronunciationHistory());
  const [practiceDates, setPracticeDates] = useState<string[]>(() =>
    storage.getPracticeDates()
  );
  const [bestBlitzScore, setBestBlitzScore] = useState<number>(() =>
    storage.getBestBlitzScore()
  );
  const [bestBlitzStreak, setBestBlitzStreak] = useState<number>(() =>
    storage.getBestBlitzStreak()
  );
  const [teacherName, setTeacherName] = useState<string>(() =>
    storage.getTeacherName()
  );

  // State chế độ chiếu toàn màn hình (Classroom Presenter)
  const [presenterState, setPresenterState] = useState<{
    phrases: readonly Phrase[];
    index: number | null;
  }>({ phrases: [], index: null });

  const [selectedCoachPhraseId, setSelectedCoachPhraseId] = useState<string>(
    CORE_PHRASES[0].id
  );
  const [coachSelectionNonce, setCoachSelectionNonce] = useState<number>(0);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);

  const streakDays = useMemo(() => calculateStreak(practiceDates), [practiceDates]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  }, []);

  const touchPracticeToday = useCallback(() => {
    const today = getTodayKey();
    setPracticeDates((prev) => (prev.includes(today) ? prev : [...prev, today]));
  }, []);

  useEffect(() => {
    let active = true;
    checkServerAiStatus().then((ready) => {
      if (active) setServerAiReady(ready);
    });
    return () => {
      active = false;
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Đồng bộ localStorage
  useEffect(() => {
    storage.setSpeechRate(speechRate);
  }, [speechRate]);

  useEffect(() => {
    storage.setSavedIds(savedIds);
  }, [savedIds]);

  useEffect(() => {
    storage.setCustomPhrases(customPhrases);
  }, [customPhrases]);

  useEffect(() => {
    storage.setStars(stars);
  }, [stars]);

  useEffect(() => {
    storage.setGameScore(gameScore);
  }, [gameScore]);

  useEffect(() => {
    storage.setMasteredIds(masteredIds);
  }, [masteredIds]);

  useEffect(() => {
    storage.setRewardedMasteredIds(rewardedMasteredIds);
  }, [rewardedMasteredIds]);

  useEffect(() => {
    storage.setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    storage.setPronunciationHistory(pronunciationHistory);
  }, [pronunciationHistory]);

  useEffect(() => {
    storage.setPracticeDates(practiceDates);
  }, [practiceDates]);

  useEffect(() => {
    storage.setBestBlitzScore(bestBlitzScore);
  }, [bestBlitzScore]);

  useEffect(() => {
    storage.setBestBlitzStreak(bestBlitzStreak);
  }, [bestBlitzStreak]);

  useEffect(() => {
    storage.setTeacherName(teacherName);
  }, [teacherName]);

  const handleSaveApiSettings = useCallback(
    (newKey: string, newModel: GeminiModelId) => {
      storage.setGeminiApiKey(newKey);
      storage.setGeminiModel(newModel);
      setApiKey(newKey);
      setGeminiModel(newModel);
      setIsApiModalOpen(false);
      playPopSound(soundEnabled);
      showToast(
        newKey
          ? `✅ Đã lưu API Key cá nhân & Model (${newModel})!`
          : `✅ Đã chọn Model (${newModel}) ở chế độ AI tự động!`
      );
    },
    [soundEnabled, showToast]
  );

  const handleClearApiKey = useCallback(() => {
    storage.setGeminiApiKey('');
    setApiKey('');
    showToast('✅ Đã chuyển về chế độ dùng API tự động của Trường!');
  }, [showToast]);

  const handleUpdateLogo = useCallback((dataUrl: string | null) => {
    setLogoSrc(dataUrl);
    storage.setSchoolLogo(dataUrl);
  }, []);

  const handleEarnStars = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      touchPracticeToday();
      setStars((prev) => {
        const next = prev + amount;
        const oldRank = getEmiRankTitle(prev);
        const newRank = getEmiRankTitle(next);
        if (oldRank !== newRank) {
          launchConfetti();
          showToast(`🎉 Chúc mừng Thầy/Cô thăng hạng: ${newRank}!`);
        }
        return next;
      });
    },
    [showToast, touchPracticeToday]
  );

  const handleAddScore = useCallback(
    (points: number) => {
      touchPracticeToday();
      setGameScore((prev) => prev + points);
    },
    [touchPracticeToday]
  );

  const handleToggleMastered = useCallback((id: string, mastered: boolean) => {
    setMasteredIds((prev) => {
      if (mastered) {
        return prev.includes(id) ? prev : [...prev, id];
      }
      return prev.filter((item) => item !== id);
    });
    if (mastered) {
      setRewardedMasteredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  }, []);

  const handleToggleSavePhrase = useCallback(
    (phrase: Phrase) => {
      const isCore = CORE_PHRASES.some((p) => p.id === phrase.id);
      const alreadySaved = savedIds.includes(phrase.id);

      if (alreadySaved) {
        setSavedIds((prev) => prev.filter((id) => id !== phrase.id));
        // Dọn dẹp câu AI tạm nếu bỏ lưu và không phải câu cá nhân tự thêm
        if (!isCore && phrase.category === 'AI tạo theo bài dạy') {
          setCustomPhrases((prev) => prev.filter((p) => p.id !== phrase.id));
        }
        showToast(`Đã bỏ lưu "${phrase.english}" khỏi mục đút túi.`);
      } else {
        if (!isCore) {
          setCustomPhrases((prev) =>
            prev.some((p) => p.id === phrase.id) ? prev : [phrase, ...prev]
          );
        }
        setSavedIds((prev) => [...prev, phrase.id]);
        playPopSound(soundEnabled);
        showToast(`Đã lưu "${phrase.english}" vào mục Đút túi!`);
      }
    },
    [savedIds, soundEnabled, showToast]
  );

  const handleSaveAllPhrases = useCallback(
    (phrasesToSave: Phrase[]) => {
      setCustomPhrases((prev) => {
        const existing = new Set(prev.map((p) => p.id));
        const toAdd = phrasesToSave.filter((p) => !existing.has(p.id));
        return [...toAdd, ...prev];
      });
      setSavedIds((prev) => {
        const set = new Set(prev);
        phrasesToSave.forEach((p) => set.add(p.id));
        return Array.from(set);
      });
      playPopSound(soundEnabled);
      showToast(`🔖 Đã lưu cả ${phrasesToSave.length} câu lệnh vào mục Đút túi!`);
    },
    [soundEnabled, showToast]
  );

  const handleAddCustomPhrase = useCallback(
    (phrase: Phrase) => {
      setCustomPhrases((prev) => [phrase, ...prev]);
      setSavedIds((prev) => (prev.includes(phrase.id) ? prev : [...prev, phrase.id]));
      playPopSound(soundEnabled);
      showToast(`📝 Đã thêm câu lệnh "${phrase.english}" vào Bộ công cụ!`);
    },
    [soundEnabled, showToast]
  );

  const handleDeleteCustomPhrase = useCallback(
    (phrase: Phrase) => {
      setCustomPhrases((prev) => prev.filter((p) => p.id !== phrase.id));
      setSavedIds((prev) => prev.filter((id) => id !== phrase.id));
      setMasteredIds((prev) => prev.filter((id) => id !== phrase.id));
      if (selectedCoachPhraseId === phrase.id) {
        setSelectedCoachPhraseId(CORE_PHRASES[0].id);
      }
      showToast(`🗑️ Đã xóa câu "${phrase.english}".`);
    },
    [selectedCoachPhraseId, showToast]
  );

  const handleSpeakEnglish = useCallback(
    (text: string, overrideRate?: SpeechRate) => {
      speakEnglish(text, overrideRate ?? speechRate, showToast);
    },
    [speechRate, showToast]
  );

  const handlePracticePhrase = useCallback((phrase: Phrase) => {
    const isCore = CORE_PHRASES.some((p) => p.id === phrase.id);
    if (!isCore) {
      setCustomPhrases((prev) =>
        prev.some((p) => p.id === phrase.id) ? prev : [phrase, ...prev]
      );
    }
    setSelectedCoachPhraseId(phrase.id);
    setCoachSelectionNonce((n) => n + 1);
    setActiveTab('coach');
    window.setTimeout(() => {
      tabContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  const handleRecordHistory = useCallback(
    (entry: {
      phraseId: string;
      phraseEnglish: string;
      score: number;
      stars: number;
      modelUsed?: string;
    }) => {
      touchPracticeToday();
      const item: PronunciationHistoryItem = {
        id: `hist_${Date.now()}`,
        ...entry,
        date: getTodayKey(),
        timestamp: Date.now(),
      };
      setPronunciationHistory((prev) => [...prev, item].slice(-60));
    },
    [touchPracticeToday]
  );

  const handleUpdateBlitzRecords = useCallback((score: number, streak: number) => {
    setBestBlitzScore((prev) => Math.max(prev, score));
    setBestBlitzStreak((prev) => Math.max(prev, streak));
  }, []);

  const handleOpenPresenter = useCallback(
    (phrases: readonly Phrase[], startIndex: number) => {
      setPresenterState({ phrases, index: startIndex });
    },
    []
  );

  const handleExportBackup = useCallback(() => {
    const payload = storage.createBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lkl-emi-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('💾 Đã xuất tệp sao lưu dữ liệu học tập (.json)!');
  }, [showToast]);

  const handleImportBackup = useCallback(
    (data: AppBackupData) => {
      setSavedIds(data.savedIds || []);
      setCustomPhrases(data.customPhrases || []);
      setStars(Number(data.stars) || 0);
      setGameScore(Number(data.gameScore) || 0);
      setMasteredIds(data.masteredIds || []);
      setRewardedMasteredIds(data.rewardedMasteredIds || data.masteredIds || []);
      setPronunciationHistory(data.pronunciationHistory || []);
      setPracticeDates(data.practiceDates || []);
      setBestBlitzScore(Number(data.bestBlitzScore) || 0);
      setBestBlitzStreak(Number(data.bestBlitzStreak) || 0);
      playRewardSound(soundEnabled);
      showToast('✅ Đã khôi phục dữ liệu học tập thành công!');
    },
    [soundEnabled, showToast]
  );

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playPopSound(true);
        showToast('Đã bật âm thanh hiệu ứng.');
      } else {
        showToast('Đã tắt âm thanh hiệu ứng.');
      }
      return next;
    });
  }, [showToast]);

  const handlePlayRewardPreview = useCallback(() => {
    if (!soundEnabled) {
      showToast('Âm thanh hiệu ứng đang tắt. Bấm biểu tượng loa bên cạnh để bật nhé!');
      return;
    }
    playRewardSound(true);
    showToast('🏅 Âm thanh khen thưởng sẵn sàng cổ vũ Thầy/Cô!');
  }, [soundEnabled, showToast]);

  // Danh sách câu AI / cá nhân đã lưu
  const savedCustomPhrases = useMemo(() => {
    const coreIds = new Set(CORE_PHRASES.map((p) => p.id));
    return customPhrases.filter(
      (p) =>
        !coreIds.has(p.id) &&
        (savedIds.includes(p.id) || p.category === 'Cá nhân tự thêm')
    );
  }, [customPhrases, savedIds]);

  // Toàn bộ câu lệnh có sẵn trong dropdown của Tab 2
  const coachPhraseList = useMemo(() => {
    const coreIds = new Set(CORE_PHRASES.map((p) => p.id));
    const extras = customPhrases.filter((p) => !coreIds.has(p.id));
    return [...CORE_PHRASES, ...extras];
  }, [customPhrases]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fe] text-slate-900">
      {/* Header cố định màu tím indigo đậm kèm nút Settings (AI) */}
      <Header
        stars={stars}
        streakDays={streakDays}
        hasPersonalKey={Boolean(apiKey)}
        serverAiReady={serverAiReady}
        currentModel={geminiModel}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onPlayRewardPreview={handlePlayRewardPreview}
        onOpenApiSettings={() => setIsApiModalOpen(true)}
        logoSrc={logoSrc}
        onUpdateLogo={handleUpdateLogo}
        onNotify={showToast}
      />

      {/* Nội dung chính */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-7">
        {/* Khối menu 5 tab gọn đẹp */}
        <NavigationMenu activeTab={activeTab} onSelectTab={setActiveTab} />

        {/* Linh vật Robot Pixel màu xanh dương */}
        <PixelRobotMascot soundEnabled={soundEnabled} />

        {/* Nội dung của tab đang chọn */}
        <div ref={tabContentRef} className="mt-2 scroll-mt-28">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'toolkit' && (
                <Toolkit
                  corePhrases={CORE_PHRASES}
                  customPhrases={customPhrases}
                  savedIds={savedIds}
                  speechRate={speechRate}
                  onChangeSpeechRate={setSpeechRate}
                  onToggleSave={handleToggleSavePhrase}
                  onAddCustomPhrase={handleAddCustomPhrase}
                  onDeleteCustomPhrase={handleDeleteCustomPhrase}
                  onSpeak={(text) => handleSpeakEnglish(text)}
                  onPractice={handlePracticePhrase}
                  onOpenPresenter={handleOpenPresenter}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'coach' && (
                <AICoach
                  phrases={coachPhraseList}
                  selectedPhraseId={selectedCoachPhraseId}
                  selectionNonce={coachSelectionNonce}
                  onSelectPhraseId={setSelectedCoachPhraseId}
                  speechRate={speechRate}
                  onChangeSpeechRate={setSpeechRate}
                  soundEnabled={soundEnabled}
                  onSpeakEnglish={(text) => handleSpeakEnglish(text)}
                  onEarnStars={handleEarnStars}
                  onRecordHistory={handleRecordHistory}
                  onOpenApiSettings={() => setIsApiModalOpen(true)}
                />
              )}

              {activeTab === 'games' && (
                <Games
                  corePhrases={CORE_PHRASES}
                  customSavedPhrases={savedCustomPhrases}
                  gameScore={gameScore}
                  masteredIds={masteredIds}
                  rewardedMasteredIds={rewardedMasteredIds}
                  bestBlitzScore={bestBlitzScore}
                  bestBlitzStreak={bestBlitzStreak}
                  soundEnabled={soundEnabled}
                  onAddScore={handleAddScore}
                  onEarnStars={handleEarnStars}
                  onToggleMastered={handleToggleMastered}
                  onUpdateBlitzRecords={handleUpdateBlitzRecords}
                  onSpeakEnglish={handleSpeakEnglish}
                />
              )}

              {activeTab === 'generator' && (
                <Generator
                  savedIds={savedIds}
                  soundEnabled={soundEnabled}
                  onToggleSave={handleToggleSavePhrase}
                  onSaveAllPhrases={handleSaveAllPhrases}
                  onSpeak={(text) => handleSpeakEnglish(text)}
                  onPractice={handlePracticePhrase}
                  onOpenPresenter={handleOpenPresenter}
                  onOpenApiSettings={() => setIsApiModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeTab === 'progress' && (
                <ProgressDashboard
                  corePhrases={CORE_PHRASES}
                  customPhrases={customPhrases}
                  savedIds={savedIds}
                  masteredIds={masteredIds}
                  stars={stars}
                  gameScore={gameScore}
                  streakDays={streakDays}
                  bestBlitzScore={bestBlitzScore}
                  bestBlitzStreak={bestBlitzStreak}
                  pronunciationHistory={pronunciationHistory}
                  teacherName={teacherName}
                  onChangeTeacherName={setTeacherName}
                  onExportBackup={handleExportBackup}
                  onImportBackup={handleImportBackup}
                  onNotify={showToast}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Footer gọn gàng */}
      <footer className="mt-10 border-t border-slate-200 bg-white/80 py-5 text-center text-xs sm:text-sm font-semibold text-slate-500">
        <div className="mx-auto max-w-7xl px-4">
          Bộ Công Cụ Đút Túi Tiếng Anh Lớp Học (EMI) — Dành riêng cho Giáo viên Trường Tiểu học Lê Kim Lăng
        </div>
      </footer>

      {/* Modal Thiết lập Model AI & API Key dự phòng */}
      <ApiSettingsModal
        isOpen={isApiModalOpen}
        serverAiReady={serverAiReady}
        currentApiKey={apiKey}
        currentModel={geminiModel}
        onSave={handleSaveApiSettings}
        onClearKey={handleClearApiKey}
        onClose={() => setIsApiModalOpen(false)}
      />

      {/* Modal Chiếu Toàn Màn Hình Lớp Học */}
      <ClassroomPresenterModal
        phrases={presenterState.phrases}
        initialIndex={presenterState.index}
        onClose={() => setPresenterState({ phrases: [], index: null })}
        onSpeak={handleSpeakEnglish}
      />

      {/* Thông báo nổi nhẹ nhàng */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3.5 text-center text-sm font-bold text-white shadow-xl"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
