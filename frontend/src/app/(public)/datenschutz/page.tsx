"use client";

import { FictionNote, Prose } from "@/components/app/public-shell";
import { useI18n } from "@/lib/i18n";

const DE = (
  <>
    <h2>1. Verantwortlicher</h2>
    <p>
      Für diese Website ist die im Impressum genannte (fiktive) FahrschulManager Software GmbH verantwortlich. Für die Daten der Fahrschülerinnen und
      Fahrschüler ist die jeweilige Fahrschule verantwortlich; FahrschulManager verarbeitet sie in deren Auftrag (Art. 28 DSGVO).
    </p>
    <h2>2. Welche Daten verarbeitet werden</h2>
    <ul>
      <li>Bei der Online-Anmeldung: Name, Geburtsdatum, Anschrift, E-Mail, optional Telefon und bei Minderjährigen Name und E-Mail einer erziehungsberechtigten Person.</li>
      <li>Während der Ausbildung: Fahrstunden mit Datum, Fahrlehrer, Fahrzeug, Bewertung der Fahraufgaben und Unterschrift, Theorie-Anwesenheit, Prüfungstermine und -ergebnisse.</li>
      <li>Für die Abrechnung: Leistungen, Rechnungen, Zahlungen und Mahnungen.</li>
      <li>Den Status von Unterlagen (Sehtest, Erste Hilfe, Passfoto). Die Dokumente selbst werden nicht hochgeladen.</li>
    </ul>
    <p>
      Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Ausbildungsvertrag) sowie Art. 6 Abs. 1 lit. c DSGVO für gesetzliche Pflichten, etwa die Aufbewahrung
      von Rechnungen nach § 147 AO und die Ausbildungsnachweise nach der Fahrschüler-Ausbildungsordnung.
    </p>
    <h2>3. Wer die Daten sieht</h2>
    <p>
      Das Büro der Fahrschule sieht alle Daten der eigenen Schüler. Fahrlehrer sehen nur ihre eigenen Termine und Schüler, aber keine Rechnungen oder Zahlungen.
      Fahrschüler sehen nur ihre eigenen Daten. Andere Fahrschulen haben keinen Zugriff. Jede Änderung wird protokolliert; IP-Adressen werden dabei nur als
      Hash gespeichert.
    </p>
    <h2>4. Speicherdauer und Löschung</h2>
    <p>
      Nach Ende der Ausbildung und Ausgleich des Kontos können die personenbezogenen Daten gelöscht werden; sie werden dann anonymisiert. Rechnungen bleiben
      wegen der gesetzlichen Aufbewahrungspflicht zehn Jahre erhalten.
    </p>
    <h2>5. Cookies und externe Dienste</h2>
    <p>
      Wir verwenden nur technisch notwendige Cookies für die Anmeldung (httpOnly) und den Schutz vor gefälschten Anfragen (CSRF). Die gewählte Sprache wird im
      Browser gespeichert. Es gibt keine Analyse- oder Marketing-Cookies, keine Tracking-Pixel und keine Dienste von Drittanbietern. Schriften werden lokal
      ausgeliefert.
    </p>
    <h2>6. Hosting</h2>
    <p>Die Anwendung wird auf einem Server in der EU betrieben. Die Verbindung ist per TLS verschlüsselt.</p>
    <h2>7. Ihre Rechte</h2>
    <p>
      Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) und
      Widerspruch (Art. 21) sowie auf Beschwerde bei einer Aufsichtsbehörde, etwa der Sächsischen Datenschutz- und Transparenzbeauftragten. Ihre Daten können
      Sie im Schülerportal unter „Unterlagen“ jederzeit als Datei herunterladen.
    </p>
  </>
);

const EN = (
  <>
    <h2>1. Controller</h2>
    <p>
      The (fictitious) FahrschulManager Software GmbH named in the legal notice is responsible for this website. The driving school is the controller for its
      students&apos; data; FahrschulManager processes it on the school&apos;s behalf (Art. 28 GDPR).
    </p>
    <h2>2. Data processed</h2>
    <ul>
      <li>When you apply online: name, date of birth, address, email, optionally phone, and for minors the name and email of a parent or guardian.</li>
      <li>During training: lessons with date, instructor, vehicle, ratings of driving tasks and signature, theory attendance, exam dates and results.</li>
      <li>For billing: services, invoices, payments and dunning notices.</li>
      <li>The status of documents (eye test, first aid, photo). The documents themselves are not uploaded.</li>
    </ul>
    <p>
      The legal basis is Art. 6(1)(b) GDPR (training contract) and Art. 6(1)(c) GDPR for legal duties such as keeping invoices (§ 147 AO) and training records
      under German driving school law.
    </p>
    <h2>3. Who sees the data</h2>
    <p>
      The school office sees all data of its own students. Instructors only see their own lessons and students, never invoices or payments. Students only see
      their own data. Other schools have no access. Every change is logged; IP addresses are only stored as a hash.
    </p>
    <h2>4. Retention and deletion</h2>
    <p>
      Once training has ended and the account is settled, personal data can be deleted; it is then anonymised. Invoices are kept for ten years as required by
      law.
    </p>
    <h2>5. Cookies and external services</h2>
    <p>
      We only use technically necessary cookies for sign-in (httpOnly) and protection against forged requests (CSRF). Your chosen language is stored in the
      browser. There are no analytics or marketing cookies, no tracking pixels and no third-party services. Fonts are served locally.
    </p>
    <h2>6. Hosting</h2>
    <p>The application runs on a server in the EU. The connection is encrypted with TLS.</p>
    <h2>7. Your rights</h2>
    <p>
      You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), portability (Art. 20) and objection (Art. 21),
      and you may complain to a supervisory authority. You can download your data at any time in the student portal under “Documents”.
    </p>
  </>
);

export default function Datenschutz() {
  const { locale } = useI18n();
  return (
    <Prose title={locale === "de" ? "Datenschutzerklärung" : "Privacy policy"}>
      <FictionNote />
      {locale === "de" ? DE : EN}
    </Prose>
  );
}
