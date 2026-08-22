import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { sendPaymentValidatedEmail } from '@/lib/email';

export async function POST(request: Request) {
  try {
    const { enrollmentId } = await request.json();
    if (!enrollmentId) {
      return NextResponse.json({ error: 'Paramètre manquant' }, { status: 400 });
    }

    const supabase = createAdminSupabase();

    // Récupérer l'enrollment
    const { data: enrollment, error: enrollError } = await supabase
      .from('enrollments')
      .select('id, student_id, amount_paid, remaining_balance, certificate_id')
      .eq('id', enrollmentId)
      .single();

    if (enrollError || !enrollment) {
      console.error('Inscription introuvable:', enrollError);
      return NextResponse.json({ error: 'Inscription introuvable' }, { status: 404 });
    }

    // Récupérer l'email et le nom de l'étudiant
    const { data: student, error: studentError } = await supabase
      .from('profiles')
      .select('email, full_name')
      .eq('id', enrollment.student_id)
      .single();

    if (studentError || !student || !student.email) {
      console.error('Email étudiant introuvable:', studentError);
      return NextResponse.json({ error: 'Email étudiant introuvable' }, { status: 404 });
    }

    // Récupérer le titre de la formation
    const { data: cert, error: certError } = await supabase
      .from('certificates')
      .select('title')
      .eq('id', enrollment.certificate_id)
      .single();

    if (certError || !cert) {
      console.error('Formation introuvable:', certError);
      return NextResponse.json({ error: 'Formation introuvable' }, { status: 404 });
    }

    const amount = enrollment.amount_paid || enrollment.remaining_balance || 0;

    const sent = await sendPaymentValidatedEmail({
      to: student.email,
      studentName: student.full_name || 'Étudiant',
      formationTitle: cert.title,
      amount,
    });

    if (sent) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: 'Échec envoi email' }, { status: 500 });
    }
  } catch (error) {
    console.error('Erreur générale:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}