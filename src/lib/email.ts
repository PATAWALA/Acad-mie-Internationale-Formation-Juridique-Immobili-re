import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const platformBaseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.apiad-lobe.com';
const loginUrl = `${platformBaseUrl}/login`;

// ============================================================
// E-mail de nouvelle soumission (pour les formateurs)
// ============================================================
type SendSubmissionEmailParams = {
  to: string[];
  studentName: string;
  formationTitle: string;
  moduleTitle: string;
  submissionUrl: string;
};

export async function sendSubmissionEmail({
  to,
  studentName,
  formationTitle,
  moduleTitle,
  submissionUrl,
}: SendSubmissionEmailParams) {
  const { data, error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `📝 Nouvelle soumission de ${studentName} – ${moduleTitle}`,
    html: `
      <h2>Nouvelle copie à corriger</h2>
      <p><strong>Étudiant :</strong> ${studentName}</p>
      <p><strong>Formation :</strong> ${formationTitle}</p>
      <p><strong>Module / Examen :</strong> ${moduleTitle}</p>
      <p><a href="${loginUrl}">Se connecter pour corriger la copie</a></p>
      <p style="color:#666; font-size:12px;">Après connexion, accédez à votre espace formateur pour consulter la soumission.</p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email:', error);
    return false;
  }
  return true;
}

// ============================================================
// E-mail de résultat d'évaluation (pour les étudiants)
// ============================================================
type SendGradingEmailParams = {
  to: string;
  studentName: string;
  formationTitle: string;
  moduleTitle: string;
  grade: number;
  maxScore: number;
  status: 'PASSED' | 'FAILED';
  feedback?: string;
};

export async function sendGradingEmail({
  to,
  studentName,
  formationTitle,
  moduleTitle,
  grade,
  maxScore,
  status,
  feedback,
}: SendGradingEmailParams) {
  const isPassed = status === 'PASSED';
  const subject = `${isPassed ? '✅' : '❌'} Résultat : ${moduleTitle}`;
  const html = `
    <h2>Résultat de votre évaluation</h2>
    <p><strong>Étudiant :</strong> ${studentName}</p>
    <p><strong>Formation :</strong> ${formationTitle}</p>
    <p><strong>Épreuve :</strong> ${moduleTitle}</p>
    <p><strong>Note :</strong> ${grade} / ${maxScore}</p>
    <p><strong>Statut :</strong> ${isPassed ? 'Validé ✔' : 'Non validé ✘'}</p>
    ${feedback ? `<p><strong>Commentaire du formateur :</strong> ${feedback}</p>` : ''}
    ${isPassed
      ? '<p>Félicitations ! Vous pouvez accéder à la suite de votre formation.</p>'
      : '<p>Nous vous encourageons à réviser et à repasser l’épreuve.</p>'}
    <p><a href="${loginUrl}">Se connecter pour voir le détail</a></p>
  `;

  const { data, error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject,
    html,
  });

  if (error) {
    console.error('Erreur envoi email de correction:', error);
    return false;
  }
  return true;
}

// ============================================================
// E-mail de nouvelle preuve de paiement (pour l'admin)
// ============================================================
type SendPaymentReceivedEmailParams = {
  to: string;
  studentName: string;
  formationTitle: string;
  amount: number;
};

export async function sendPaymentReceivedEmail({
  to,
  studentName,
  formationTitle,
  amount,
}: SendPaymentReceivedEmailParams) {
  const { data, error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `🔔 Nouvelle preuve de paiement de ${studentName}`,
    html: `
      <h2>Nouvelle preuve de paiement</h2>
      <p><strong>Étudiant :</strong> ${studentName}</p>
      <p><strong>Formation :</strong> ${formationTitle}</p>
      <p><strong>Montant :</strong> ${amount.toLocaleString()} FCFA</p>
      <p><a href="${loginUrl}">Se connecter pour valider</a></p>
      <p style="color:#666; font-size:12px;">Accédez à votre espace admin après connexion.</p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email admin:', error);
    return false;
  }
  return true;
}

// ============================================================
// E-mail de paiement validé (pour l'étudiant)
// ============================================================
type SendPaymentValidatedEmailParams = {
  to: string;
  studentName: string;
  formationTitle: string;
  amount: number;
};

export async function sendPaymentValidatedEmail({
  to,
  studentName,
  formationTitle,
  amount,
}: SendPaymentValidatedEmailParams) {
  const { data, error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `✅ Paiement validé - ${formationTitle}`,
    html: `
      <h2>Paiement validé</h2>
      <p>Bonjour ${studentName},</p>
      <p>Votre paiement pour la formation <strong>${formationTitle}</strong> (${amount.toLocaleString()} FCFA) a été validé.</p>
      <p>Vous pouvez dès maintenant accéder à votre formation.</p>
      <p><a href="${loginUrl}">Se connecter pour accéder à votre formation</a></p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email étudiant:', error);
    return false;
  }
  return true;
}