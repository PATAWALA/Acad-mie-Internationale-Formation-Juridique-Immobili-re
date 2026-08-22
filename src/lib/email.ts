import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const platformBaseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.apiad-lobe.com';

type SendSubmissionEmailParams = {
  to: string[];
  studentName: string;
  formationTitle: string;
  moduleTitle: string;
  submissionUrl: string; // gardé en secours, mais plus affiché directement
};

export async function sendSubmissionEmail({
  to,
  studentName,
  formationTitle,
  moduleTitle
}: SendSubmissionEmailParams) {
  const correctionLink = `${platformBaseUrl}/dashboard/enseignant`;

  const { error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `📝 Nouvelle soumission de ${studentName} – ${moduleTitle}`,
    html: `
      <h2>Nouvelle copie à corriger</h2>
      <p><strong>Étudiant :</strong> ${studentName}</p>
      <p><strong>Formation :</strong> ${formationTitle}</p>
      <p><strong>Module / Examen :</strong> ${moduleTitle}</p>
      <p><a href="${correctionLink}">Accéder à l'espace de correction</a></p>
      <p style="color:#666; font-size:12px;">Connectez-vous à votre espace enseignant pour consulter et corriger la copie.</p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email:', error);
    return false;
  }
  return true;
}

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
  const adminLink = `${platformBaseUrl}/dashboard/admin`;

  const { error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `🔔 Nouvelle preuve de paiement de ${studentName}`,
    html: `
      <h2>Nouvelle preuve de paiement</h2>
      <p><strong>Étudiant :</strong> ${studentName}</p>
      <p><strong>Formation :</strong> ${formationTitle}</p>
      <p><strong>Montant :</strong> ${amount.toLocaleString()} FCFA</p>
      <p><a href="${adminLink}">Accéder à l'espace admin pour valider</a></p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email admin:', error);
    return false;
  }
  return true;
}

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
  const studentLink = `${platformBaseUrl}/dashboard/etudiant`;

  const {error } = await resend.emails.send({
    from: 'APIAD <notifications@apiad-lobe.com>',
    to,
    subject: `✅ Paiement validé - ${formationTitle}`,
    html: `
      <h2>Paiement validé</h2>
      <p>Bonjour ${studentName},</p>
      <p>Votre paiement pour la formation <strong>${formationTitle}</strong> (${amount.toLocaleString()} FCFA) a été validé.</p>
      <p>Vous pouvez dès maintenant accéder à votre formation.</p>
      <p><a href="${studentLink}">Accéder à mon espace étudiant</a></p>
    `,
  });

  if (error) {
    console.error('Erreur envoi email étudiant:', error);
    return false;
  }
  return true;
}