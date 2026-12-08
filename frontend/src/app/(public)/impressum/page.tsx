"use client";

import { FictionNote, Prose } from "@/components/app/public-shell";
import { useI18n } from "@/lib/i18n";

export default function Impressum() {
  const { locale } = useI18n();
  const de = locale === "de";
  return (
    <Prose title={de ? "Impressum" : "Legal notice"}>
      <FictionNote />
      <h2>{de ? "Angaben gemäß § 5 DDG" : "Information according to § 5 DDG"}</h2>
      <p>
        FahrschulManager Software GmbH ({de ? "fiktiv" : "fictitious"})
        <br />
        Musterstraße 12
        <br />
        04109 Leipzig
      </p>
      <p>
        {de ? "Vertreten durch die Geschäftsführung" : "Represented by the management"}: Erika Beispiel ({de ? "fiktiv" : "fictitious"})
        <br />
        {de ? "Registergericht" : "Register court"}: Amtsgericht Leipzig, HRB 000000 ({de ? "fiktiv" : "fictitious"})
      </p>
      <h2>{de ? "Kontakt" : "Contact"}</h2>
      <p>E-Mail: kontakt@fahrschulmanager.example</p>
      <h2>{de ? "Verantwortlich für das Portfolio-Projekt" : "Responsible for the portfolio project"}</h2>
      <p>
        {de
          ? "Portfolio-Projekt zur Softwareentwicklung. Der Quellcode ist öffentlich auf GitHub einsehbar; Kontaktangaben stehen im dortigen Profil."
          : "Software development portfolio project. The source code is public on GitHub; contact details are in the profile there."}
      </p>
      <h2>{de ? "Haftung für Inhalte" : "Liability for content"}</h2>
      <p>
        {de
          ? "Diese Demo dient ausschließlich der Vorführung. Es werden keine echten Fahrstunden gebucht, keine Zahlungen ausgeführt und keine E-Mails versendet. Die Daten werden jede Nacht zurückgesetzt."
          : "This demo is for demonstration only. No real lessons are booked, no payments are made and no e-mails are sent. The data is reset every night."}
      </p>
    </Prose>
  );
}
