import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Web3Bento, CardsTile, DailyStrip, ChartTile, Gauge } from '../../components/ui/web3-bento';
import { BentoTile, QuickTile } from '../../components/kit';
import { Badge, Button, Divider, ErrorState, ListItem, Loading, PressScale, Screen, Txt } from '../../components/ui';
import { api } from '../../lib/api';
import { money } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { CATEGORY_ICON, serviceHref } from '../../lib/icons';
import { LOCATIONS, serviceById, visitName } from '../../lib/shared/platform';
import { fonts, space, useTheme } from '../../lib/theme';
import { useAsync } from '../../lib/useAsync';

export default function Home() {
  const c = useTheme();
  const { t, lang, tr, pick } = useI18n();
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useAsync(() =>
    Promise.all([api.me(), api.wallet(), api.appointments(), api.serviceRequests(), api.consents()]),
  );
  const [hideAmounts, setHideAmounts] = useState(false);

  if (!data && loading) return <Loading />;
  if (!data && error) return <ErrorState error={error} onRetry={reload} />;
  const [me, wallet, appointments, requests, consents] = data!;
  const { summary, person, preferences } = me;
  const unread = summary.unreadMessages;
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? tr('Good morning', 'Bonjour') : hour < 18 ? tr('Good afternoon', 'Bon après-midi') : tr('Good evening', 'Bonsoir');
  const today = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric' }).format(
    new Date(),
  );

  const favs = preferences.favouriteCards.map((id) => wallet.find((w) => w.id === id)).filter((w) => !!w);
  const licence = wallet.find((w) => w.type === 'driver_licence');
  const cards = favs.length ? favs : wallet;
  const otherCards = cards.filter((cr) => cr.id !== licence?.id);
  const columns = width < 370 ? 2 : 3;
  const openRequests = requests.filter((r) => r.status === 'action_required' || r.status === 'awaiting_payment').length;
  const pendingConsents = consents.filter((x) => x.status === 'pending' && !x.expired).length;
  const next = appointments.find((a) => a.status === 'upcoming' || a.status === 'checked_in');
  const nextLoc = next && LOCATIONS.find((l) => l.id === next.locationId);
  const favServices = preferences.favouriteServices.map(serviceById).filter((s) => !!s);
  const dueColor = summary.overdueFines ? c.danger : c.text;

  const bell = (
    <PressScale
      onPress={() => router.push('/inbox')}
      accessibilityLabel={`${t('inbox')}, ${unread}`}
      style={[styles.bell, { backgroundColor: c.control, borderColor: c.border }]}
    >
      <Ionicons name="notifications-outline" size={22} color={c.text} />
      {unread > 0 && (
        <View style={[styles.bellDot, { backgroundColor: c.danger, borderColor: c.surface }]}>
          <Text style={[styles.bellDotText, { color: c.primaryText }]}>{unread}</Text>
        </View>
      )}
    </PressScale>
  );

  const toneIcon = { danger: 'alert-circle', warning: 'time', info: 'information-circle' } as const;

  const parts = [
    { label: tr('Tickets', 'Contraventions'), value: summary.openFines, color: c.primary },
    { label: tr('Requests', 'Demandes'), value: openRequests, color: c.lilac },
    { label: tr('Data requests', 'Demandes de données'), value: pendingConsents, color: c.textMuted },
  ];
  const count = parts.reduce((n, item) => n + item.value, 0);
  const ink = c.primaryText;
  const hero = (
    <BentoTile style={{ flexGrow: 1 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1, gap: 4 }}>
          <Txt v="display" accessibilityRole="header" style={{ fontSize: 28 }}>
            {greeting}, <Text style={{ color: c.accent }}>{person.givenNames.split(' ')[0]}</Text>
          </Txt>
          <Txt v="caption" muted>
            {today.charAt(0).toUpperCase() + today.slice(1)}
          </Txt>
        </View>
        <View style={{ maxWidth: '100%' }}>
          <Txt v="caption" muted>
            {t('totalDue')}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text
              style={[styles.amount, { color: dueColor }]}
              accessibilityLabel={hideAmounts ? tr('Amount hidden', 'Montant masqué') : money(summary.openFinesTotal, lang)}
            >
              {hideAmounts ? '•••' : money(summary.openFinesTotal, lang)}
            </Text>
            <PressScale
              onPress={() => setHideAmounts((h) => !h)}
              accessibilityLabel={hideAmounts ? tr('Show', 'Afficher') : tr('Hide', 'Masquer')}
              style={[styles.eye, { backgroundColor: c.surfaceAlt }]}
            >
              <Ionicons name={hideAmounts ? 'eye-outline' : 'eye-off-outline'} size={17} color={c.textMuted} />
            </PressScale>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Badge label={`${summary.openFines} ${tr('open', 'en cours')}`} tone="info" />
            {!!summary.overdueFines && <Badge label={`${summary.overdueFines} ${t('overdue')}`} tone="danger" />}
          </View>
        </View>
      </View>
      <DailyStrip events={[...requests, ...appointments]} />
    </BentoTile>
  );
  const shortcuts = (
    <View style={{ gap: space.sm }}>
      <View style={styles.sectionHead}>
        <Txt v="section" accessibilityRole="header">
          {tr('Quick access', 'Accès rapide')}
        </Txt>
      </View>
      {(() => {
        const items = [
          { icon: 'file-tray-full', label: tr('My requests', 'Mes demandes'), badge: openRequests, to: '/requests', highlight: true },
          { icon: 'calendar', label: tr('Appointments', 'Rendez-vous'), to: '/appointments' },
          { icon: 'create', label: tr('Sign', 'Signer'), to: '/sign' },
          { icon: 'qr-code', label: tr('Verify', 'Vérifier'), to: '/verify' },
          { icon: 'hand-left', label: tr('Data requests', 'Demandes de données'), badge: pendingConsents, to: '/consents' },
          { icon: 'card', label: tr('Payments', 'Paiements'), to: '/payments' },
          { icon: 'location', label: tr('Locations', 'Bureaux'), to: '/locations' },
          { icon: 'car', label: tr('Vehicles', 'Véhicules'), to: '/vehicles' },
          { icon: 'help-buoy', label: tr('Help', 'Aide'), to: '/help' },
        ] as const;
        const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, r) => items.slice(r * columns, r * columns + columns));
        return rows.map((row, r) => (
          <View key={r} style={styles.quickRow}>
            {row.map((it) => (
              <QuickTile
                key={it.to}
                icon={it.icon}
                label={it.label}
                badge={'badge' in it ? it.badge : undefined}
                highlight={'highlight' in it ? it.highlight : undefined}
                onPress={() => router.push(it.to as never)}
              />
            ))}
            {row.length < columns && Array.from({ length: columns - row.length }, (_, k) => <View key={`s${k}`} style={{ flex: 1 }} />)}
          </View>
        ));
      })()}
    </View>
  );
  const visit = (
    <BentoTile
      title={tr('Next visit', 'Prochaine visite')}
      onPress={() => router.push(next ? `/appointments/${next.id}` : '/appointments/book')}
    >
      {next && nextLoc ? (
        <View style={{ gap: 4 }}>
          <Text style={[styles.monoMd, { color: c.text }]}>{next.time}</Text>
          <Txt v="caption" muted numberOfLines={2}>
            {next.date}
            {'\n'}
            {pick(visitName(next.serviceId))}
          </Txt>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Ionicons name="calendar-outline" size={22} color={c.accent} />
          <Txt v="callout">{tr('Book an appointment', 'Prendre rendez-vous')}</Txt>
        </View>
      )}
    </BentoTile>
  );
  const activity = (
    <BentoTile title={tr('Needs your attention', 'À faire')}>
      {summary.actions.length === 0 ? (
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', paddingVertical: space.xs }}>
          <Ionicons name="checkmark-circle" size={22} color={c.success} />
          <Txt v="callout" muted style={{ flex: 1 }}>
            {tr('You’re all set: nothing needs your attention right now.', 'Tout est en ordre : rien ne demande votre attention.')}
          </Txt>
        </View>
      ) : (
        summary.actions.slice(0, 5).map((a, i) => (
          <View key={`${a.kind}${a.id}`}>
            {i > 0 && <Divider inset={52} />}
            <ListItem
              icon={toneIcon[a.tone]}
              tone={a.tone === 'info' ? undefined : a.tone}
              title={pick(a.title)}
              subtitle={pick(a.subtitle)}
              right={
                a.days !== undefined && a.days >= 0 ? (
                  <Badge label={`${a.days} ${tr('d', 'j')}`} tone={a.days < 30 ? 'warning' : 'info'} />
                ) : undefined
              }
              onPress={() => router.push(a.link as never)}
            />
          </View>
        ))
      )}
      {summary.openFines > 1 && (
        <Button
          title={`${tr('Pay all tickets', 'Payer toutes les contraventions')}${hideAmounts ? '' : ' · ' + money(summary.openFinesTotal, lang)}`}
          size="md"
          icon="flash"
          onPress={() =>
            router.push({
              pathname: '/pay',
              params: {
                kind: 'all-fines',
                id: 'all',
                amount: String(summary.openFinesTotal),
                label: tr(`${summary.openFines} tickets`, `${summary.openFines} contraventions`),
              },
            })
          }
        />
      )}
    </BentoTile>
  );
  const favourites =
    favServices.length > 0 ? (
      <BentoTile
        title={tr('Favourite services', 'Services favoris')}
        action={tr('Customize', 'Personnaliser')}
        onAction={() => router.push('/favourites?kind=services')}
      >
        {favServices.map((s, i) => (
          <View key={s.id}>
            {i > 0 && <Divider inset={52} />}
            <ListItem icon={CATEGORY_ICON[s.category]} title={pick(s.name)} onPress={() => router.push(serviceHref(s))} />
          </View>
        ))}
      </BentoTile>
    ) : null;
  return (
    <Screen wide refreshing={loading} onRefresh={reload}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
        <View>
          <Badge label="Ontario" tone="info" />
        </View>
        <PressScale
          onPress={() => router.push('/account')}
          style={{ borderRadius: 30, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: c.text }}
        >
          <Txt v="caption" color={c.bg} style={{ fontFamily: fonts.mono }}>
            {person.givenNames[0]}
            {person.surname[0]}
          </Txt>
        </PressScale>
        <PressScale
          accessibilityLabel={tr('Adjust glass', 'Régler le verre')}
          onPress={() => router.push('/appearance')}
          style={[styles.bell, { backgroundColor: c.control, borderColor: c.border }]}
        >
          <Ionicons name="options-outline" color={c.text} size={21} />
        </PressScale>
        {bell}
      </View>
      <Web3Bento
        hero={hero}
        cards={<CardsTile cards={licence ? [licence, ...otherCards] : otherCards} />}
        gauge={<Gauge wallet={wallet} />}
        chart={<ChartTile requests={requests} appointments={appointments} />}
        allocation={
          <BentoTile title={tr('Open items', 'Éléments en cours')}>
            <Txt v="title" style={{ fontFamily: fonts.monoBold }}>
              {count}
            </Txt>
            <View
              style={{ height: 32, flexDirection: 'row', gap: 4, backgroundColor: count ? 'transparent' : c.surfaceAlt, borderRadius: 8 }}
            >
              {parts
                .filter((x) => x.value)
                .map((item) => (
                  <View
                    key={item.label}
                    style={{ flexGrow: Number(item.value), flexBasis: 0, backgroundColor: item.color, borderRadius: 8 }}
                  />
                ))}
            </View>
            {parts.map((item) => (
              <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.color }} />
                <Txt v="caption" style={{ flex: 1 }}>
                  {item.label}
                </Txt>
                <Txt v="mono">{item.value}</Txt>
              </View>
            ))}
          </BentoTile>
        }
        visit={visit}
        highlight={
          <BentoTile accent title={t('tabFines')} style={{ flexGrow: 1 }}>
            <Txt v="amount" color={ink} style={{ fontSize: 52, lineHeight: 60 }}>
              {summary.openFines}
            </Txt>
            <Txt v="callout" color={ink}>
              {tr('Open tickets', 'Contraventions en cours')}
            </Txt>
            <View style={{ padding: 14, borderRadius: 16, backgroundColor: '#00000018', gap: 10 }}>
              <Txt v="caption" color={ink}>
                {t('overdue')} · {summary.overdueFines}
              </Txt>
              <View style={{ height: 6, backgroundColor: '#00000020', borderRadius: 6 }}>
                <View
                  style={{
                    height: 6,
                    borderRadius: 6,
                    backgroundColor: ink,
                    width: `${(100 * summary.overdueFines) / (summary.openFines || 1)}%`,
                  }}
                />
              </View>
            </View>
            <View style={{ marginTop: 'auto', paddingTop: 24, gap: 8 }}>
              <Txt v="caption" color={ink}>
                {t('totalDue')}
              </Txt>
              <Txt v="title" style={{ fontFamily: fonts.monoBold }} color={ink}>
                {hideAmounts ? '•••' : money(summary.openFinesTotal, lang)}
              </Txt>
              <PressScale
                onPress={() => router.push('/fines')}
                style={{ backgroundColor: ink, padding: 14, borderRadius: 16, alignItems: 'center' }}
              >
                <Txt v="strong" color={c.primary}>
                  {tr('View tickets', 'Voir les contraventions')}
                </Txt>
              </PressScale>
            </View>
          </BentoTile>
        }
        shortcuts={shortcuts}
        activity={
          <View style={{ gap: 12 }}>
            {activity}
            {favourites}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bell: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  bellDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
  },
  bellDotText: { fontSize: 11, fontFamily: fonts.bold },
  amount: { flexShrink: 1, fontFamily: fonts.monoBold, fontSize: 32, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  monoMd: { fontFamily: fonts.monoBold, fontSize: 24, letterSpacing: -0.6, fontVariant: ['tabular-nums'] },
  eye: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { paddingHorizontal: 2, marginTop: space.sm },
  quickRow: { flexDirection: 'row', gap: space.md },
});
