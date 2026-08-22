import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { sendPaymentReceivedEmail } from '@/lib/email';

const ADMIN_EMAIL = process.env.ADMIN_NOTIFICATION_EMAIL || 'jeanlouislobe11@gmail.com';

export async function POST(request: Request) {
  try {
    const { studentId, enrollmentId } = await request.json();
    if (!studentId || !enrollmentId) {
      return NextResponse.json({ error: 'Paramètres manquants' }, { status: 400 });
    }

    const supabase = createAdminSupabase();

    // Récupérer le nom de l'étudiant
    const { data: student, error: studentError } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', studentId)
      .single();

    if (studentError || !student) {
      console.error('Étudiant introuvable:', studentError);
      return NextResponse.json({ error: 'Étudiant introuvable' }, { status: 404 });
    }

    // Récupérer l'enrollment
    const { data: enrollment, error: enrollError } = await supabase
      .from('enrollments')
      .select('id, certificate_id, remaining_balance')
      .eq('id', enrollmentId)
      .single();

    if (enrollError || !enrollment) {
      console.error('Inscription introuvable:', enrollError);
      return NextResponse.json({ error: 'Inscription introuvable' }, { status: 404 });
    }

    // Récupérer le titre de la formation
    const { data: cert, error: certError } = await supabase
      .from('certificates')
      .select('title')
      .eq('id', enrollment.certificate_id)
      .single();

    if (certError || !cert) {
      console.error('Certificat introuvable:', certError);
      return NextResponse.json({ error: 'Formation introuvable' }, { status: 404 });
    }

    const amount = enrollment.remaining_balance || 0;

    const sent = await sendPaymentReceivedEmail({
      to: ADMIN_EMAIL,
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