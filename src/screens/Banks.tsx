import {
  IonAccordion,
  IonAccordionGroup,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
} from '@ionic/react';
import { useState } from 'react';
import { Mark, Screen } from '../components';
import {
  CHECKED_ON,
  GROUPS,
  PROVIDERS,
  RULE_DETAIL,
  RULE_TEXT,
  type Provider,
} from '../lib/providers';

function BankRow({ provider: p }: { provider: Provider }) {
  return (
    <IonAccordion value={p.id} className="bank">
      <IonItem slot="header">
        <span slot="start" className="row-mark">
          <Mark provider={p} />
        </span>
        <IonLabel>
          <h2>{p.name}</h2>
          <p className={`rule rule-${p.rule}`}>{RULE_TEXT[p.rule]}</p>
        </IonLabel>
      </IonItem>
      <div slot="content" className="bank-more">
        <p>{p.note || RULE_DETAIL[p.rule]}</p>
        {p.source && (
          <a href={p.source} target="_blank" rel="noreferrer">
            Open the {p.name} page
          </a>
        )}
      </div>
    </IonAccordion>
  );
}

export function Banks() {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const found = PROVIDERS.filter((p) => p.name.toLowerCase().includes(wanted));

  return (
    <Screen title="Banks">
      <IonSearchbar
        placeholder="Search banks and e-wallets"
        value={search}
        onIonInput={(e) => setSearch(e.detail.value ?? '')}
      />

      {!wanted && (
        <section className="expiry">
          <h2>Do QRs expire?</h2>
          <p>
            A personal QR for receiving money usually keeps working. BDO and CIMB say theirs don’t
            expire. No expiry period turned up for the others listed here.
          </p>
          <h3>These do, so don’t save them here</h3>
          <dl>
            <div>
              <dt>5 minutes to 24 hours</dt>
              <dd>Cash withdrawal and deposit QRs</dd>
            </div>
            <div>
              <dt>Often 30 minutes to 1 hour</dt>
              <dd>One-time QRs from an online checkout</dd>
            </div>
          </dl>
          <h3>When to get a new QR</h3>
          <p>
            Your account or mobile number changes, your bank merges with another, or a payer sees
            “Invalid QR”.
          </p>
        </section>
      )}

      {GROUPS.map((group) => {
        const rows = found.filter((p) => p.group === group);
        return (
          rows.length > 0 && (
            <section key={group}>
              <h2 className="group-title">{group}</h2>
              <IonList inset>
                <IonAccordionGroup>
                  {rows.map((p) => (
                    <BankRow key={p.id} provider={p} />
                  ))}
                </IonAccordionGroup>
              </IonList>
            </section>
          )
        );
      })}

      {found.length === 0 && (
        <p className="no-results">
          No bank called “{search.trim()}” in this list. You can still add its QR and choose Other.
        </p>
      )}

      <p className="footnote">
        From a search of each provider’s public pages on {CHECKED_ON}. This can change at any time,
        so your bank’s app has the final word.
      </p>
    </Screen>
  );
}
