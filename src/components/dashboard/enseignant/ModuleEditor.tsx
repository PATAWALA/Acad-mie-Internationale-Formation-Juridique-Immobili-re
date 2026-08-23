'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClientComponent } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import {
  BookOpen, Wrench, GraduationCap, Plus, Trash2, HelpCircle,
  FileText, Video, FileArchive, Link2, X, Upload, Loader2, Pencil,
  ListChecks, Save
} from 'lucide-react';
import HtmlContentViewer from '../../HtmlContentViewer';
import { textToHtml } from '@/lib/textToHtml';

/* eslint-disable @next/next/no-img-element */

interface ModuleEditorProps {
  module: any;
  onUpdate: () => void;
}

// ✅ Type élargi avec 'QUIZ' pour correspondre à la base
type LessonType = 'TEXT' | 'VIDEO' | 'PDF' | 'LINK' | 'QUIZ';

interface Lesson {
  id: string;
  module_id: string;
  title: string;
  content_type: LessonType | string | null; // content_type est string|null dans la DB
  content_url?: string | null;
  content_body?: string | null;
  category: string | null;
  position: number | null;
}

interface TPOption {
  id?: string;
  option_text: string;
  is_correct: boolean | null;
  position: number | null;
}

interface TPQuestion {
  id?: string;
  question_text: string;
  position: number | null;
  options?: TPOption[];
}

interface TpQuestionDraft {
  id?: string;
  question_text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correct: 'A' | 'B' | 'C' | 'D';
}

interface QuizQuestion {
  id: number;
  lesson_id: string | null;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  position: number | null;
}

export default function ModuleEditor({ module, onUpdate }: ModuleEditorProps) {
  const supabase = createClientComponent();
  const [activeTab, setActiveTab] = useState<'theoretical' | 'practical' | 'exams'>('theoretical');

  // Données principales
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);

  // Données TP (questions et options par lesson_id)
  const [tpData, setTpData] = useState<Record<string, TPQuestion[]>>({});

  // Formulaire leçon (création + édition)
  const [showAddLesson, setShowAddLesson] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lessonType, setLessonType] = useState<LessonType>('TEXT');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonUrl, setLessonUrl] = useState('');
  const [lessonBodyRaw, setLessonBodyRaw] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // Formulaire examen
  const [showAddExam, setShowAddExam] = useState(false);
  const [editingExam, setEditingExam] = useState<any | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examDescription, setExamDescription] = useState('');
  const [examImages, setExamImages] = useState<string[]>([]);
  const [examFiles, setExamFiles] = useState<string[]>([]);
  const [uploadingExamFile, setUploadingExamFile] = useState(false);

  // Modale QCM
  const [activeQuizLesson, setActiveQuizLesson] = useState<Lesson | null>(null);
  const [editingQuizQuestion, setEditingQuizQuestion] = useState<QuizQuestion | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState<'A' | 'B' | 'C' | 'D'>('A');

  // Modale TP (création + édition)
  const [showTpModal, setShowTpModal] = useState(false);
  const [editingTpLesson, setEditingTpLesson] = useState<Lesson | null>(null);
  const [tpTitle, setTpTitle] = useState('');
  const [tpStatement, setTpStatement] = useState('');
  const [tpQuestions, setTpQuestions] = useState<TpQuestionDraft[]>([]);
  const [tpQuestionText, setTpQuestionText] = useState('');
  const [tpOptionA, setTpOptionA] = useState('');
  const [tpOptionB, setTpOptionB] = useState('');
  const [tpOptionC, setTpOptionC] = useState('');
  const [tpOptionD, setTpOptionD] = useState('');
  const [tpCorrectAnswer, setTpCorrectAnswer] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [editingTpQuestionIndex, setEditingTpQuestionIndex] = useState<number | null>(null);

  // ----- Fonctions utilitaires -----
  const sanitizeFileName = (fileName: string) => {
    return fileName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9.\-_]/g, '_')
      .replace(/\s+/g, '_');
  };

  const stripHtml = (html: string): string => {
    if (!html) return '';
    return html
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // ----- Récupération des données TP (déclarée avant fetchData) -----
  const fetchTpData = useCallback(async (lessonIds: string[]) => {
    const newTpData: Record<string, TPQuestion[]> = {};
    for (const lessonId of lessonIds) {
      const { data: questions } = await supabase
        .from('tp_questions')
        .select('*')
        .eq('lesson_id', lessonId)
        .order('position', { ascending: true });
      if (questions) {
        const questionsWithOptions: TPQuestion[] = [];
        for (const q of questions) {
          const { data: options } = await supabase
            .from('tp_options')
            .select('*')
            .eq('tp_question_id', q.id)
            .order('position', { ascending: true });
          questionsWithOptions.push({
            id: q.id,
            question_text: q.question_text,
            position: q.position ?? 0,
            options: (options || []).map(opt => ({
              id: opt.id,
              option_text: opt.option_text,
              is_correct: Boolean(opt.is_correct),
              position: opt.position ?? 0,
            })),
          });
        }
        newTpData[lessonId] = questionsWithOptions;
      }
    }
    setTpData(newTpData);
  }, [supabase]);

  // ----- Chargement des leçons et assessments -----
  const fetchData = useCallback(async () => {
    const { data: l } = await supabase
      .from('lessons')
      .select('id, title, content_type, content_url, content_body, category, position')
      .eq('module_id', module.id)
      .order('position', { ascending: true });
    if (l) {
      setLessons(l as Lesson[]);
      const practicalIds = l
        .filter((lesson: any) => lesson.category === 'PRATIQUE' && lesson.content_type !== 'QUIZ')
        .map((lesson: any) => lesson.id);
      if (practicalIds.length > 0) {
        await fetchTpData(practicalIds);
      } else {
        setTpData({});
      }
    }

    const { data: a } = await supabase
      .from('assessments')
      .select('id, title, description, type')
      .eq('module_id', module.id);
    if (a) setAssessments(a);
  }, [supabase, module.id, fetchTpData]);

  const fetchQuizQuestions = useCallback(async (lessonId: string) => {
    const { data } = await supabase
      .from('quiz_questions')
      .select('*')
      .eq('lesson_id', lessonId)
      .order('position', { ascending: true });
    if (data) setQuizQuestions(data as QuizQuestion[]);
  }, [supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  useEffect(() => {
    if (activeQuizLesson) {
      const timer = setTimeout(() => {
        fetchQuizQuestions(activeQuizLesson.id);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [activeQuizLesson, fetchQuizQuestions]);

  // ----- Filtres -----
  const theoreticalLessons = lessons.filter(l => l.category === 'THEORIQUE');
  const practicalLessons = lessons.filter(l => l.category === 'PRATIQUE' && l.content_type !== 'QUIZ');
  const quizLessons = lessons.filter(l => l.content_type === 'QUIZ');

  // ----- Gestion des leçons (théorique / QCM) -----
  const handleEditTheoreticalLesson = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonType((lesson.content_type as LessonType) || 'TEXT');
    if (lesson.content_type === 'TEXT') {
      setLessonBodyRaw(stripHtml(lesson.content_body || ''));
      setLessonUrl('');
    } else {
      setLessonUrl(lesson.content_url || '');
      setLessonBodyRaw('');
    }
    setShowAddLesson(true);
  };

  const resetLessonForm = () => {
    setEditingLesson(null);
    setLessonTitle('');
    setLessonUrl('');
    setLessonBodyRaw('');
    setLessonType('TEXT');
    setShowAddLesson(false);
  };

  const handleSaveLesson = async () => {
    if (!lessonTitle.trim()) return;
    if (lessonType === 'PDF' && !lessonUrl) {
      alert('Veuillez télécharger un fichier PDF.');
      return;
    }
    const category = activeTab === 'theoretical' ? 'THEORIQUE' : 'PRATIQUE';
    const contentBody = lessonType === 'TEXT' ? textToHtml(lessonBodyRaw) : null;
    const position = category === 'THEORIQUE'
      ? theoreticalLessons.length + 1
      : lessonType === 'QUIZ'
        ? quizLessons.length + 1
        : practicalLessons.length + 1;

    if (editingLesson) {
      const { error } = await supabase
        .from('lessons')
        .update({
          title: lessonTitle,
          content_type: lessonType,
          content_url: lessonUrl.trim() || null,
          content_body: contentBody,
        })
        .eq('id', editingLesson.id);
      if (error) {
        alert('Erreur de mise à jour : ' + error.message);
        return;
      }
    } else {
      const { data, error } = await supabase.from('lessons').insert({
        module_id: module.id,
        title: lessonTitle,
        content_type: lessonType,
        content_url: lessonUrl.trim() || null,
        content_body: contentBody,
        category,
        position,
      }).select('*').single();

      if (error) {
        alert('Erreur: ' + error.message);
        return;
      }

      if (lessonType === 'QUIZ' && data) {
        setActiveQuizLesson(data as Lesson);
      }
    }

    resetLessonForm();
    fetchData();
    onUpdate();
  };

  const cleanOption = (text: string) => {
    return text.replace(/\s*\([^)]*Bonne réponse[^)]*\)/gi, '');
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!confirm('Supprimer cette leçon ?')) return;
    const lesson = lessons.find(l => l.id === lessonId);
    if (lesson?.content_type === 'QUIZ') {
      await supabase.from('quiz_questions').delete().eq('lesson_id', lessonId);
      await supabase.from('lessons').delete().eq('id', lessonId);
    } else if (lesson?.category === 'PRATIQUE' && lesson?.content_type !== 'QUIZ') {
      await handleDeleteTp(lessonId);
      return;
    } else {
      await supabase.from('lessons').delete().eq('id', lessonId);
    }
    fetchData();
    onUpdate();
  };

  // ----- Gestion des QCM -----
  const handleAddQuizQuestion = async () => {
    const cleanedQuestion = questionText.trim();
    const cleanedA = cleanOption(optionA.trim());
    const cleanedB = cleanOption(optionB.trim());
    const cleanedC = cleanOption(optionC.trim());
    const cleanedD = cleanOption(optionD.trim());

    if (!cleanedQuestion || !activeQuizLesson) return;
    if (!cleanedA || !cleanedB || !cleanedC || !cleanedD) {
      alert('Veuillez remplir les 4 options.');
      return;
    }

    if (editingQuizQuestion) {
      const { error } = await supabase
        .from('quiz_questions')
        .update({
          question: cleanedQuestion,
          option_a: cleanedA,
          option_b: cleanedB,
          option_c: cleanedC,
          option_d: cleanedD,
          correct_answer: correctAnswer,
        })
        .eq('id', editingQuizQuestion.id);
      if (!error) {
        setEditingQuizQuestion(null);
        resetQuizFormFields();
        fetchQuizQuestions(activeQuizLesson.id);
        onUpdate();
      }
    } else {
      const { error } = await supabase.from('quiz_questions').insert({
        lesson_id: activeQuizLesson.id,
        question: cleanedQuestion,
        option_a: cleanedA,
        option_b: cleanedB,
        option_c: cleanedC,
        option_d: cleanedD,
        correct_answer: correctAnswer,
        position: quizQuestions.length + 1,
      });

      if (!error) {
        resetQuizFormFields();
        fetchQuizQuestions(activeQuizLesson.id);
        onUpdate();
      }
    }
  };

  const resetQuizFormFields = () => {
    setQuestionText('');
    setOptionA('');
    setOptionB('');
    setOptionC('');
    setOptionD('');
    setCorrectAnswer('A');
    setEditingQuizQuestion(null);
  };

  const handleEditQuizQuestion = (q: QuizQuestion) => {
    setEditingQuizQuestion(q);
    setQuestionText(q.question);
    setOptionA(q.option_a);
    setOptionB(q.option_b);
    setOptionC(q.option_c);
    setOptionD(q.option_d);
    setCorrectAnswer(q.correct_answer as 'A' | 'B' | 'C' | 'D');
  };

  const handleDeleteQuestion = async (id: number) => {
    if (!confirm('Supprimer cette question ?')) return;
    await supabase.from('quiz_questions').delete().eq('id', id);
    if (activeQuizLesson) fetchQuizQuestions(activeQuizLesson.id);
    onUpdate();
  };

  const handleDeleteQuiz = async (lessonId: string) => {
    if (!confirm('Supprimer ce QCM et toutes ses questions ?')) return;
    await supabase.from('quiz_questions').delete().eq('lesson_id', lessonId);
    await supabase.from('lessons').delete().eq('id', lessonId);
    fetchData();
    onUpdate();
  };

  // ----- Gestion des TP -----
  const openTpModalForCreation = () => {
    setEditingTpLesson(null);
    setTpTitle('');
    setTpStatement('');
    setTpQuestions([]);
    setEditingTpQuestionIndex(null);
    setShowTpModal(true);
  };

  const openTpModalForEditing = (lesson: Lesson) => {
    setEditingTpLesson(lesson);
    setTpTitle(lesson.title);
    setTpStatement(stripHtml(lesson.content_body || ''));

    const questions = tpData[lesson.id] || [];
    const draftQuestions: TpQuestionDraft[] = questions.map(q => {
      const options = q.options || [];
      const correctIndex = options.findIndex(o => o.is_correct);
      const correctLetter = correctIndex >= 0 ? (['A', 'B', 'C', 'D'][correctIndex] as 'A' | 'B' | 'C' | 'D') : 'A';
      return {
        id: q.id,
        question_text: stripHtml(q.question_text),
        optionA: stripHtml(options[0]?.option_text || ''),
        optionB: stripHtml(options[1]?.option_text || ''),
        optionC: stripHtml(options[2]?.option_text || ''),
        optionD: stripHtml(options[3]?.option_text || ''),
        correct: correctLetter,
      };
    });
    setTpQuestions(draftQuestions);
    setEditingTpQuestionIndex(null);
    setShowTpModal(true);
  };

  const handleAddTpQuestion = () => {
    const cleanedQuestion = tpQuestionText.trim();
    const cleanedA = cleanOption(tpOptionA.trim());
    const cleanedB = cleanOption(tpOptionB.trim());
    const cleanedC = cleanOption(tpOptionC.trim());
    const cleanedD = cleanOption(tpOptionD.trim());

    if (!cleanedQuestion || !cleanedA || !cleanedB || !cleanedC || !cleanedD) {
      alert('Veuillez remplir la question et les 4 propositions.');
      return;
    }

    const newQuestion: TpQuestionDraft = {
      question_text: cleanedQuestion,
      optionA: cleanedA,
      optionB: cleanedB,
      optionC: cleanedC,
      optionD: cleanedD,
      correct: tpCorrectAnswer,
    };

    if (editingTpQuestionIndex !== null) {
      setTpQuestions(prev => {
        const updated = [...prev];
        updated[editingTpQuestionIndex] = {
          ...updated[editingTpQuestionIndex],
          ...newQuestion,
        };
        return updated;
      });
      setEditingTpQuestionIndex(null);
    } else {
      setTpQuestions(prev => [...prev, newQuestion]);
    }

    setTpQuestionText('');
    setTpOptionA('');
    setTpOptionB('');
    setTpOptionC('');
    setTpOptionD('');
    setTpCorrectAnswer('A');
  };

  const handleEditTpQuestion = (index: number) => {
    const q = tpQuestions[index];
    setTpQuestionText(q.question_text);
    setTpOptionA(q.optionA);
    setTpOptionB(q.optionB);
    setTpOptionC(q.optionC);
    setTpOptionD(q.optionD);
    setTpCorrectAnswer(q.correct);
    setEditingTpQuestionIndex(index);
  };

  const handleDeleteTpQuestion = (index: number) => {
    if (!confirm('Supprimer cette question du TP ?')) return;
    setTpQuestions(prev => prev.filter((_, i) => i !== index));
    if (editingTpQuestionIndex === index) {
      setEditingTpQuestionIndex(null);
      setTpQuestionText('');
      setTpOptionA('');
      setTpOptionB('');
      setTpOptionC('');
      setTpOptionD('');
      setTpCorrectAnswer('A');
    }
  };

  const handleSaveTp = async () => {
    if (!tpTitle.trim() || !tpStatement.trim()) return;
    if (tpQuestions.length === 0) {
      alert('Ajoutez au moins une question au TP.');
      return;
    }

    const statementHtml = textToHtml(tpStatement);

    if (editingTpLesson) {
      const { error: lessonUpdateError } = await supabase
        .from('lessons')
        .update({
          title: tpTitle,
          content_body: statementHtml,
        })
        .eq('id', editingTpLesson.id);
      if (lessonUpdateError) {
        alert('Erreur mise à jour TP : ' + lessonUpdateError.message);
        return;
      }

      const { data: existingQuestions } = await supabase
        .from('tp_questions')
        .select('id')
        .eq('lesson_id', editingTpLesson.id);
      if (existingQuestions && existingQuestions.length > 0) {
        const questionIds = existingQuestions.map(q => q.id);
        await supabase.from('tp_options').delete().in('tp_question_id', questionIds);
        await supabase.from('tp_questions').delete().eq('lesson_id', editingTpLesson.id);
      }

      for (let i = 0; i < tpQuestions.length; i++) {
        const q = tpQuestions[i];
        const { data: questionData, error: questionError } = await supabase.from('tp_questions').insert({
          lesson_id: editingTpLesson.id,
          question_text: q.question_text,
          position: i + 1,
        }).select('*').single();

        if (questionError || !questionData) {
          alert('Erreur ajout question TP');
          continue;
        }

        const options = [
          { text: q.optionA, isCorrect: q.correct === 'A' },
          { text: q.optionB, isCorrect: q.correct === 'B' },
          { text: q.optionC, isCorrect: q.correct === 'C' },
          { text: q.optionD, isCorrect: q.correct === 'D' },
        ];

        for (let j = 0; j < options.length; j++) {
          await supabase.from('tp_options').insert({
            lesson_id: editingTpLesson.id,
            tp_question_id: questionData.id,
            option_text: options[j].text,
            is_correct: options[j].isCorrect,
            position: j + 1,
          });
        }
      }

      setShowTpModal(false);
      setEditingTpLesson(null);
      setTpTitle('');
      setTpStatement('');
      setTpQuestions([]);
      fetchData();
      onUpdate();
    } else {
      const { data: tpLesson, error: tpLessonError } = await supabase.from('lessons').insert({
        module_id: module.id,
        title: tpTitle,
        content_type: 'TEXT',
        content_body: statementHtml,
        category: 'PRATIQUE',
        position: practicalLessons.length + 1,
      }).select('*').single();

      if (tpLessonError || !tpLesson) {
        alert('Erreur création TP : ' + (tpLessonError?.message || 'inconnue'));
        return;
      }

      for (let i = 0; i < tpQuestions.length; i++) {
        const q = tpQuestions[i];
        const { data: questionData, error: questionError } = await supabase.from('tp_questions').insert({
          lesson_id: tpLesson.id,
          question_text: q.question_text,
          position: i + 1,
        }).select('*').single();

        if (questionError || !questionData) {
          alert('Erreur ajout question TP');
          continue;
        }

        const options = [
          { text: q.optionA, isCorrect: q.correct === 'A' },
          { text: q.optionB, isCorrect: q.correct === 'B' },
          { text: q.optionC, isCorrect: q.correct === 'C' },
          { text: q.optionD, isCorrect: q.correct === 'D' },
        ];

        for (let j = 0; j < options.length; j++) {
          await supabase.from('tp_options').insert({
            lesson_id: tpLesson.id,
            tp_question_id: questionData.id,
            option_text: options[j].text,
            is_correct: options[j].isCorrect,
            position: j + 1,
          });
        }
      }

      setTpTitle('');
      setTpStatement('');
      setTpQuestions([]);
      setShowTpModal(false);
      fetchData();
      onUpdate();
    }
  };

  const handleDeleteTp = async (lessonId: string) => {
    if (!confirm('Supprimer ce TP et toutes ses questions ?')) return;
    const { data: tpQuestionIds } = await supabase.from('tp_questions').select('id').eq('lesson_id', lessonId);
    const ids = tpQuestionIds?.map(q => q.id) || [];
    if (ids.length > 0) {
      await supabase.from('tp_options').delete().in('tp_question_id', ids);
    }
    await supabase.from('tp_questions').delete().eq('lesson_id', lessonId);
    await supabase.from('lessons').delete().eq('id', lessonId);
    fetchData();
    onUpdate();
  };

  // ----- Uploads et gestion des examens -----
  const handlePdfUpload = async (file: File) => {
    if (!file) return;
    setUploadingPdf(true);
    const cleanName = sanitizeFileName(file.name);
    const fileName = `${Date.now()}_${cleanName}`;
    const { error: uploadError } = await supabase.storage
      .from('course-pdfs')
      .upload(fileName, file);
    if (uploadError) {
      alert('Upload échoué : ' + uploadError.message);
      setUploadingPdf(false);
      return;
    }
    const { data: publicUrlData } = supabase.storage
      .from('course-pdfs')
      .getPublicUrl(fileName);
    setLessonUrl(publicUrlData.publicUrl);
    setUploadingPdf(false);
  };

  const handleExamFileUpload = async (file: File) => {
    if (!file) return;
    setUploadingExamFile(true);
    const cleanName = sanitizeFileName(file.name);
    const fileName = `${Date.now()}_${cleanName}`;
    const { error: uploadError } = await supabase.storage
      .from('course-pdfs')
      .upload(fileName, file);
    if (uploadError) {
      alert('Upload échoué : ' + uploadError.message);
      setUploadingExamFile(false);
      return;
    }
    const { data: publicUrlData } = supabase.storage
      .from('course-pdfs')
      .getPublicUrl(fileName);
    if (file.type.startsWith('image/')) {
      setExamImages(prev => [...prev, publicUrlData.publicUrl]);
    } else {
      setExamFiles(prev => [...prev, publicUrlData.publicUrl]);
    }
    setUploadingExamFile(false);
  };

  const handleEditExam = (exam: any) => {
    setEditingExam(exam);
    setExamTitle(exam.title);
    setExamDescription(exam.description || '');
    setExamImages([]);
    setExamFiles([]);
    setShowAddExam(true);
  };

  const handleAddExam = async () => {
    if (!examTitle.trim()) return;
    let fullDescription = examDescription.trim() || '';
    if (examImages.length > 0) {
      fullDescription += '\n\n📷 DOCUMENTS IMAGES :\n';
      examImages.forEach((url, i) => {
        fullDescription += `Image ${i + 1}: ${url}\n`;
      });
    }
    if (examFiles.length > 0) {
      fullDescription += '\n📄 DOCUMENTS PDF :\n';
      examFiles.forEach((url, i) => {
        fullDescription += `PDF ${i + 1}: ${url}\n`;
      });
    }

    if (editingExam) {
      const { error } = await supabase
        .from('assessments')
        .update({ title: examTitle, description: fullDescription.trim() || null })
        .eq('id', editingExam.id);
      if (!error) {
        setShowAddExam(false);
        setEditingExam(null);
        setExamTitle('');
        setExamDescription('');
        setExamImages([]);
        setExamFiles([]);
      }
    } else {
      const { error } = await supabase.from('assessments').insert({
        module_id: module.id,
        course_id: module.course_id,
        title: examTitle,
        description: fullDescription.trim() || null,
        type: 'EXAM',
      });
      if (!error) {
        setShowAddExam(false);
        setEditingExam(null);
        setExamTitle('');
        setExamDescription('');
        setExamImages([]);
        setExamFiles([]);
      }
    }
    fetchData();
    onUpdate();
  };

  const handleDeleteExam = async (id: string) => {
    if (!confirm('Supprimer cet examen ?')) return;
    await supabase.from('assessments').delete().eq('id', id);
    fetchData();
    onUpdate();
  };

  // ----- Types de leçons (pour l'affichage) -----
  const lessonTypes = [
    { type: 'TEXT', icon: FileText, label: 'Texte', color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { type: 'VIDEO', icon: Video, label: 'Vidéo', color: 'text-red-400', bg: 'bg-red-500/10' },
    { type: 'PDF', icon: FileArchive, label: 'PDF', color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { type: 'LINK', icon: Link2, label: 'Lien', color: 'text-green-400', bg: 'bg-green-500/10' },
  ];

  return (
    <div className="space-y-4">
      {/* Onglets */}
      <div className="flex gap-2">
        <button onClick={() => setActiveTab('theoretical')} className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors", activeTab === 'theoretical' ? "bg-blue-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white")}>
          <BookOpen className="w-4 h-4" /> Théorique <span className="text-xs opacity-75">({theoreticalLessons.length})</span>
        </button>
        <button onClick={() => setActiveTab('practical')} className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors", activeTab === 'practical' ? "bg-blue-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white")}>
          <Wrench className="w-4 h-4" /> Pratique <span className="text-xs opacity-75">({practicalLessons.length + quizLessons.length})</span>
        </button>
        <button onClick={() => setActiveTab('exams')} className={cn("flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors", activeTab === 'exams' ? "bg-blue-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white")}>
          <GraduationCap className="w-4 h-4" /> Examens <span className="text-xs opacity-75">({assessments.length})</span>
        </button>
      </div>

      {/* Onglet Théorique */}
      {activeTab === 'theoretical' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">Contenu de cours : leçons, vidéos, PDF, liens. Les auditeurs lisent ce contenu avant de passer aux exercices.</p>
          <button onClick={() => { resetLessonForm(); setShowAddLesson(true); }}
            className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-slate-500 transition-colors">
            <Plus className="w-4 h-4" /> Ajouter une leçon théorique
          </button>

          {showAddLesson && (
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {lessonTypes.map((type) => (
                  <button key={type.type} onClick={() => setLessonType(type.type as LessonType)}
                    className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors", lessonType === type.type ? `${type.bg} ${type.color} border-current` : "border-slate-600 text-slate-400 hover:text-white")}>
                    <type.icon className="w-4 h-4" /> {type.label}
                  </button>
                ))}
              </div>
              <input type="text" placeholder="Titre de la leçon" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
              {lessonType === 'TEXT' && (
                <>
                  <textarea placeholder="Contenu... (séparez les paragraphes par une ligne vide, utilisez - pour une liste, ## pour un sous-titre)" value={lessonBodyRaw} onChange={(e) => setLessonBodyRaw(e.target.value)}
                    rows={6} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none" />
                  {lessonBodyRaw && (
                    <div className="p-3 bg-slate-900/80 border border-slate-700 rounded-lg">
                      <p className="text-xs text-slate-400 mb-2">Aperçu :</p>
                      <HtmlContentViewer content={textToHtml(lessonBodyRaw)} />
                    </div>
                  )}
                </>
              )}
              {lessonType === 'VIDEO' && (
                <input type="text" placeholder="URL de la vidéo" value={lessonUrl} onChange={(e) => setLessonUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
              )}
              {lessonType === 'PDF' && (
                <div className="space-y-2">
                  <label className="flex items-center justify-center gap-2 py-4 border-2 border-dashed border-slate-600 rounded-xl cursor-pointer hover:border-slate-400 transition-colors">
                    <Upload className="w-4 h-4 text-slate-400" />
                    <span className="text-sm text-slate-400">
                      {uploadingPdf ? 'Upload en cours...' : 'Cliquez pour choisir un PDF'}
                    </span>
                    <input type="file" accept=".pdf" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handlePdfUpload(file); }} />
                  </label>
                  {uploadingPdf && <Loader2 className="w-4 h-4 text-blue-400 animate-spin mx-auto" />}
                  {lessonUrl && !uploadingPdf && <p className="text-xs text-green-400">✅ PDF téléchargé</p>}
                </div>
              )}
              {lessonType === 'LINK' && (
                <input type="text" placeholder="URL du lien" value={lessonUrl} onChange={(e) => setLessonUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
              )}
              <div className="flex gap-2">
                <button onClick={handleSaveLesson} disabled={!lessonTitle.trim() || (lessonType === 'PDF' && !lessonUrl) || uploadingPdf}
                  className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                  {editingLesson ? 'Enregistrer' : 'Ajouter'}
                </button>
                <button onClick={resetLessonForm} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
              </div>
            </div>
          )}

          {theoreticalLessons.length === 0 ? (
            <p className="text-center text-slate-500 text-sm py-6">Aucune leçon théorique</p>
          ) : (
            theoreticalLessons.map((lesson) => (
              <div key={lesson.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white text-sm font-medium">{lesson.title}</span>
                      <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                        {lessonTypes.find(t => t.type === lesson.content_type)?.label || lesson.content_type}
                      </span>
                    </div>
                    {lesson.content_type === 'TEXT' && lesson.content_body && (
                      <div className="mt-2 p-2 bg-slate-900/50 rounded-lg max-h-32 overflow-y-auto">
                        <HtmlContentViewer content={lesson.content_body} />
                      </div>
                    )}
                    {lesson.content_type !== 'TEXT' && lesson.content_url && (
                      <p className="text-xs text-slate-400 mt-1 truncate">{lesson.content_url}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <button onClick={() => handleEditTheoreticalLesson(lesson)} className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors" title="Modifier">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDeleteLesson(lesson.id)} className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors" title="Supprimer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Onglet Pratique */}
      {activeTab === 'practical' && (
        <div className="space-y-6">
          <p className="text-sm text-slate-400">Exercices pratiques : les TP sont des études de cas avec propositions, les QCM sont des questionnaires à choix multiples.</p>

          {/* Section TP */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white font-semibold">Travaux Pratiques</h3>
              <button onClick={openTpModalForCreation} className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium">
                <Plus className="w-4 h-4" /> Ajouter un TP
              </button>
            </div>
            {practicalLessons.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">Aucun TP pour le moment.</p>
            ) : (
              practicalLessons.map((tp) => {
                const questions = tpData[tp.id] || [];
                return (
                  <div key={tp.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3 mb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="text-white font-medium">{tp.title}</h4>
                        {tp.content_body && (
                          <div className="mt-1 p-2 bg-slate-900/50 rounded-lg">
                            <HtmlContentViewer content={tp.content_body} />
                          </div>
                        )}
                        {questions.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <p className="text-xs text-slate-400 font-medium">Questions :</p>
                            {questions.map((q, idx) => (
                              <div key={q.id || idx} className="bg-slate-900/30 rounded p-2">
                                <p className="text-sm text-white">Q{idx + 1}. {stripHtml(q.question_text)}</p>
                                <div className="grid grid-cols-2 gap-1 mt-1">
                                  {q.options?.map((opt, oi) => (
                                    <span key={opt.id || oi} className={cn("text-xs px-2 py-0.5 rounded", opt.is_correct ? "bg-green-500/10 text-green-400 font-semibold" : "text-slate-400")}>
                                      {String.fromCharCode(65 + oi)}) {stripHtml(opt.option_text)}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                        <button onClick={() => openTpModalForEditing(tp)} className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors" title="Modifier">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteTp(tp.id)} className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors" title="Supprimer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Section QCM */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-white font-semibold">QCM</h3>
              <button onClick={() => { resetLessonForm(); setLessonType('QUIZ'); setShowAddLesson(true); }} className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-sm font-medium">
                <Plus className="w-4 h-4" /> Ajouter un QCM
              </button>
            </div>

            {showAddLesson && lessonType === 'QUIZ' && (
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3 mb-4">
                <p className="text-sm text-slate-400">Donnez un titre au QCM, puis vous pourrez ajouter les questions juste après l'enregistrement.</p>
                <input type="text" placeholder="Titre du QCM" value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" />
                <div className="flex gap-2">
                  <button onClick={handleSaveLesson} disabled={!lessonTitle.trim()}
                    className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                    {editingLesson ? 'Enregistrer' : 'Créer le QCM'}
                  </button>
                  <button onClick={resetLessonForm} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
                </div>
              </div>
            )}

            {quizLessons.length === 0 ? (
              <p className="text-slate-500 text-sm py-4">Aucun QCM pour le moment.</p>
            ) : (
              quizLessons.map((quiz) => (
                <div key={quiz.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3 mb-2 flex items-center justify-between">
                  <span className="text-white text-sm">{quiz.title}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setActiveQuizLesson(quiz)} className="text-violet-400 hover:text-violet-300 text-xs underline">Gérer les questions</button>
                    <button onClick={() => handleDeleteQuiz(quiz.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Onglet Examens */}
      {activeTab === 'exams' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">Examens de passage : ils valident le module. Les auditeurs doivent obtenir au moins 10/20 pour passer au module suivant.</p>
          <button onClick={() => { setEditingExam(null); setExamTitle(''); setExamDescription(''); setExamImages([]); setExamFiles([]); setShowAddExam(true); }}
            className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:text-white hover:border-slate-500 transition-colors">
            <Plus className="w-4 h-4" /> Ajouter un examen
          </button>

          {showAddExam && (
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3">
              <input type="text" placeholder="Titre de l'examen" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} autoFocus
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
              <textarea placeholder="Consignes de l'examen..." value={examDescription} onChange={(e) => setExamDescription(e.target.value)} rows={4}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none" />
              {examDescription && (
                <div className="p-3 bg-slate-900/80 border border-slate-700 rounded-lg">
                  <p className="text-xs text-slate-400 mb-2">Aperçu :</p>
                  <HtmlContentViewer content={examDescription} />
                </div>
              )}
              <div className="space-y-2">
                <p className="text-xs text-slate-400 font-medium">Documents à joindre :</p>
                <label className="flex items-center justify-center gap-2 py-3 border-2 border-dashed border-slate-600 rounded-xl cursor-pointer hover:border-slate-400 transition-colors">
                  <Upload className="w-4 h-4 text-slate-400" />
                  <span className="text-sm text-slate-400">{uploadingExamFile ? 'Upload en cours...' : 'Ajouter une image ou un PDF'}</span>
                  <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleExamFileUpload(file); }} />
                </label>
                {uploadingExamFile && <Loader2 className="w-4 h-4 text-blue-400 animate-spin mx-auto" />}
                {examImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {examImages.map((url, i) => (
                      <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-700">
                        <img src={url} alt={`Image ${i + 1}`} className="w-full h-full object-cover" />
                        <button onClick={() => setExamImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-0 right-0 bg-red-500 text-white rounded-bl-lg p-0.5"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                )}
                {examFiles.length > 0 && (
                  <div className="space-y-1">
                    {examFiles.map((url, i) => (
                      <div key={i} className="flex items-center justify-between bg-slate-900 rounded-lg p-2">
                        <span className="text-xs text-slate-400 flex items-center gap-2"><FileText className="w-3 h-3" /> PDF {i + 1}</span>
                        <button onClick={() => setExamFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-300"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={handleAddExam} disabled={!examTitle.trim() || uploadingExamFile}
                  className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">{editingExam ? 'Enregistrer' : 'Ajouter'}</button>
                <button onClick={() => { setShowAddExam(false); setEditingExam(null); }} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
              </div>
            </div>
          )}

          {assessments.length === 0 ? (
            <p className="text-center text-slate-500 text-sm py-6">Aucun examen</p>
          ) : (
            assessments.map((exam) => (
              <div key={exam.id} className="flex items-center justify-between bg-slate-800/30 border border-slate-700/50 rounded-lg p-3">
                <div className="flex-1 min-w-0">
                  <span className="text-white text-sm font-medium block truncate">{exam.title}</span>
                  {exam.description && <p className="text-slate-500 text-xs mt-0.5 line-clamp-1 overflow-hidden">{stripHtml(exam.description).substring(0, 80)}...</p>}
                  <div className="flex items-center gap-2 mt-1">
                    {exam.description?.includes('📷') && <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-500/10 text-blue-400 text-[10px] rounded-full">📷 Images</span>}
                    {exam.description?.includes('📄') && <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-500/10 text-green-400 text-[10px] rounded-full">📄 PDFs</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                  <button onClick={() => handleEditExam(exam)} className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors" title="Modifier"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => handleDeleteExam(exam.id)} className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors" title="Supprimer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modale TP */}
      <AnimatePresence>
        {showTpModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowTpModal(false)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-800">
                <h3 className="text-white font-semibold flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-orange-400" />
                  {editingTpLesson ? 'Modifier le TP' : 'Créer un TP'}
                </h3>
                <button onClick={() => setShowTpModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                <p className="text-sm text-slate-400">Donnez un titre et un énoncé, puis ajoutez plusieurs questions avec leurs propositions.</p>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Titre du TP</label>
                  <input type="text" placeholder="Ex : Dénomination juridique du contrat" value={tpTitle} onChange={(e) => setTpTitle(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Énoncé du TP</label>
                  <textarea placeholder="Collez ici le texte de l'énoncé. Vous pouvez utiliser des sauts de ligne, des tirets pour les listes, etc." value={tpStatement} onChange={(e) => setTpStatement(e.target.value)} rows={4} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 resize-none" />
                  {tpStatement && (
                    <div className="p-3 bg-slate-800/50 border border-slate-700 rounded-lg mt-1">
                      <p className="text-xs text-slate-400 mb-2">Aperçu de l'énoncé :</p>
                      <HtmlContentViewer content={textToHtml(tpStatement)} />
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <p className="text-sm text-slate-400 mb-2">Questions du TP</p>
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <label className="text-xs text-slate-400 mb-1 block">Question</label>
                      <input type="text" placeholder="Écrivez ici la question" value={tpQuestionText} onChange={(e) => setTpQuestionText(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Proposition A</label>
                        <input type="text" placeholder="Texte de la proposition A" value={tpOptionA} onChange={(e) => setTpOptionA(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Proposition B</label>
                        <input type="text" placeholder="Texte de la proposition B" value={tpOptionB} onChange={(e) => setTpOptionB(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Proposition C</label>
                        <input type="text" placeholder="Texte de la proposition C" value={tpOptionC} onChange={(e) => setTpOptionC(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400 mb-1 block">Proposition D</label>
                        <input type="text" placeholder="Texte de la proposition D" value={tpOptionD} onChange={(e) => setTpOptionD(e.target.value)} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 mb-1 block">Bonne réponse</label>
                      <div className="flex gap-2">
                        {['A', 'B', 'C', 'D'].map((letter) => (
                          <button key={letter} onClick={() => setTpCorrectAnswer(letter as any)} className={cn("w-10 h-10 rounded-lg font-bold", tpCorrectAnswer === letter ? "bg-green-500 text-white" : "bg-slate-800 text-slate-400")}>{letter}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleAddTpQuestion} className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm">
                        {editingTpQuestionIndex !== null ? 'Mettre à jour la question' : 'Ajouter cette question'}
                      </button>
                      {editingTpQuestionIndex !== null && (
                        <button onClick={() => setEditingTpQuestionIndex(null)} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
                      )}
                    </div>
                  </div>
                </div>

                {tpQuestions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-400 font-medium">Questions ajoutées ({tpQuestions.length})</p>
                    {tpQuestions.map((q, idx) => (
                      <div key={idx} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-2">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="text-white text-sm">Q{idx + 1}. {q.question_text}</p>
                            <p className="text-xs text-slate-400">A: {q.optionA} | B: {q.optionB} | C: {q.optionC} | D: {q.optionD}</p>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                            <button onClick={() => handleEditTpQuestion(idx)} className="p-1 text-blue-400 hover:text-blue-300"><Pencil className="w-4 h-4" /></button>
                            <button onClick={() => handleDeleteTpQuestion(idx)} className="p-1 text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <button onClick={handleSaveTp} disabled={!tpTitle.trim() || !tpStatement.trim() || tpQuestions.length === 0}
                    className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                    {editingTpLesson ? 'Enregistrer les modifications' : 'Enregistrer le TP'}
                  </button>
                  <button onClick={() => setShowTpModal(false)} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modale QCM */}
      <AnimatePresence>
        {activeQuizLesson && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setActiveQuizLesson(null)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-800">
                <h3 className="text-white font-semibold flex items-center gap-2"><HelpCircle className="w-5 h-5 text-violet-400" /> Questions du QCM : {activeQuizLesson.title}</h3>
                <button onClick={() => setActiveQuizLesson(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Question</label>
                    <input type="text" value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="Ex: Quelle est la première étape ?" className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className="text-xs text-slate-400 mb-1 block">Option A</label><input type="text" value={optionA} onChange={(e) => setOptionA(e.target.value)} placeholder="Texte de l'option A" className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
                    <div><label className="text-xs text-slate-400 mb-1 block">Option B</label><input type="text" value={optionB} onChange={(e) => setOptionB(e.target.value)} placeholder="Texte de l'option B" className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
                    <div><label className="text-xs text-slate-400 mb-1 block">Option C</label><input type="text" value={optionC} onChange={(e) => setOptionC(e.target.value)} placeholder="Texte de l'option C" className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
                    <div><label className="text-xs text-slate-400 mb-1 block">Option D</label><input type="text" value={optionD} onChange={(e) => setOptionD(e.target.value)} placeholder="Texte de l'option D" className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Bonne réponse</label>
                    <div className="flex gap-2">
                      {['A', 'B', 'C', 'D'].map((letter) => (
                        <button key={letter} onClick={() => setCorrectAnswer(letter as 'A' | 'B' | 'C' | 'D')} className={cn("w-12 h-12 rounded-lg font-bold text-lg transition-colors", correctAnswer === letter ? "bg-green-500 text-white" : "bg-slate-800 text-slate-400 hover:text-white")}>{letter}</button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleAddQuizQuestion} disabled={!questionText.trim() || !optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim()}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                      {editingQuizQuestion ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      {editingQuizQuestion ? 'Mettre à jour' : 'Ajouter la question'}
                    </button>
                    {editingQuizQuestion && (
                      <button onClick={() => { setEditingQuizQuestion(null); resetQuizFormFields(); }} className="px-4 py-2 bg-slate-700 text-slate-400 hover:text-white rounded-lg text-sm">Annuler</button>
                    )}
                  </div>
                </div>

                {quizQuestions.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-slate-800">
                    <p className="text-xs text-slate-400 font-medium">Questions ajoutées ({quizQuestions.length})</p>
                    {quizQuestions.map((q, index) => {
                      const optionsMap: Record<string, string> = { A: q.option_a, B: q.option_b, C: q.option_c, D: q.option_d };
                      return (
                        <div key={q.id} className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-white text-sm font-medium">Q{index + 1}. {q.question}</p>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <button onClick={() => handleEditQuizQuestion(q)} className="p-1 text-blue-400 hover:text-blue-300"><Pencil className="w-4 h-4" /></button>
                              <button onClick={() => handleDeleteQuestion(q.id)} className="p-1 text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1 mt-2">
                            {['A', 'B', 'C', 'D'].map((letter) => (
                              <span key={letter} className={cn("text-xs px-2 py-1 rounded", q.correct_answer === letter ? "bg-green-500/10 text-green-400 font-semibold" : "text-slate-400")}>{letter}) {optionsMap[letter]}</span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}