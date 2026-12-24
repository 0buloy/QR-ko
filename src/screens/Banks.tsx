import { IonItem, IonLabel, IonList, IonListHeader } from '@ionic/react';
import { Mark, Screen } from '../components';
import { CHECKED_ON, GROUPS, PROVIDERS, RULE_TEXT } from '../lib/providers';

export function Banks() {
  return (
    <Screen title="Do QRs expire?">
      <section className="prose">
        <p>
          <strong>A personal QR for receiving money usually keeps working.</strong> BDO and CIMB say
          theirs don’t expire. No expiry period turned up for the others listed here.
        </p>
        <p>These do expire, so don’t save them here:</p>
        <ul>
          <li>Cash withdrawal and deposit QRs, which last from 5 minutes to 24 hours</li>
          <li>One-time QRs from an online checkout, which often last 30 minutes to 1 hour</li>
        </ul>
        <p>
          Get a new QR if your account or mobile number changes, your bank merges with another, or a
          payer sees “Invalid QR”.
        </p>
      </section>

      {GROUPS.map((group) => (
        <IonList inset key={group} className="bank-list">
          <IonListHeader>
            <IonLabel>{group}</IonLabel>
          </IonListHeader>
          {PROVIDERS.filter((p) => p.group === group).map((p) => (
            <IonItem key={p.id}>
              <span slot="start" className="bank-mark">
                <Mark provider={p} />
              </span>
              <IonLabel className="bank">
                <h2>{p.name}</h2>
                <p className={`rule rule-${p.rule}`}>{RULE_TEXT[p.rule]}</p>
                {p.note && <p>{p.note}</p>}
                {p.source && (
                  <a href={p.source} target="_blank" rel="noreferrer">
                    {p.name} page
                  </a>
                )}
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      ))}

      <p className="footnote">
        From a search of each provider’s public pages on {CHECKED_ON}. This can change at any time,
        so your bank’s app has the final word.
      </p>
    </Screen>
  );
}
