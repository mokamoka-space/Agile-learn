import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';

const API = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

type Group = { id: number; name: string; count?: number };
type Detail = {
  members: { id: number; nickname: string }[];
  memos: { id: number; nickname: string; text: string }[];
};
type Screen =
  | { name: 'home' }
  | { name: 'create' }
  | { name: 'join' }
  | { name: 'room'; group: Group; nickname: string };

async function request(path: string, body?: object) {
  const res = await fetch(API + path, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// 3秒ごとに最新の情報を取りに行く
function usePolling<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = () =>
    request(path)
      .then(d => { setData(d); setError(''); })
      .catch(() => setError('サーバーに接続できません'));
  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [path]);
  return { data, error, load };
}

function Button({ title, onPress, sub }: { title: string; onPress: () => void; sub?: boolean }) {
  return (
    <Pressable onPress={onPress}
      style={({ pressed }) => [s.button, sub && s.buttonSub, pressed && { opacity: 0.7 }]}>
      <Text style={[s.buttonText, sub && { color: INK }]}>{title}</Text>
    </Pressable>
  );
}

function Input(props: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return <TextInput {...props} placeholderTextColor="#7A819C" style={s.input} />;
}

function Page({ title, onBack, children }: { title: string; onBack?: () => void; children: React.ReactNode }) {
  return (
    <View style={s.page}>
      <View style={s.header}>
        {onBack && <Pressable onPress={onBack}><Text style={s.back}>‹ 戻る</Text></Pressable>}
        <Text style={s.title}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const home = () => setScreen({ name: 'home' });
  const enter = (group: Group, nickname: string) => setScreen({ name: 'room', group, nickname });

  if (screen.name === 'create') return <Create onBack={home} onEnter={enter} />;
  if (screen.name === 'join') return <Join onBack={home} onEnter={enter} />;
  if (screen.name === 'room') return <Room group={screen.group} nickname={screen.nickname} onBack={home} />;

  return (
    <Page title="みんなでアジャイル">
      <Text style={s.lead}>小さく作って、見せ合って、学ぼう。</Text>
      <Button title="グループをつくる" onPress={() => setScreen({ name: 'create' })} />
      <Button title="グループに参加する" sub onPress={() => setScreen({ name: 'join' })} />
    </Page>
  );
}

type FlowProps = { onBack: () => void; onEnter: (g: Group, nickname: string) => void };

function Create({ onBack, onEnter }: FlowProps) {
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');

  const create = () =>
    request('/groups', { name, nickname })
      .then(g => onEnter(g, nickname.trim()))
      .catch(e => setError(e.message));

  return (
    <Page title="グループをつくる" onBack={onBack}>
      <Input placeholder="グループ名" value={name} onChangeText={setName} />
      <Input placeholder="あなたのニックネーム" value={nickname} onChangeText={setNickname} />
      {!!error && <Text style={s.error}>{error}</Text>}
      <Button title="作成する" onPress={create} />
    </Page>
  );
}

function Join({ onBack, onEnter }: FlowProps) {
  const { data, error } = usePolling<Group[]>('/groups');
  const [selected, setSelected] = useState<Group | null>(null);
  const [nickname, setNickname] = useState('');
  const [joinError, setJoinError] = useState('');

  if (selected) {
    const join = () =>
      request(`/groups/${selected.id}/join`, { nickname })
        .then(g => onEnter(g, nickname.trim()))
        .catch(e => setJoinError(e.message));
    return (
      <Page title={selected.name} onBack={() => setSelected(null)}>
        <Input placeholder="ニックネーム" value={nickname} onChangeText={setNickname} />
        {!!joinError && <Text style={s.error}>{joinError}</Text>}
        <Button title="参加する" onPress={join} />
      </Page>
    );
  }

  return (
    <Page title="グループを選ぶ" onBack={onBack}>
      {!!error && <Text style={s.error}>{error}</Text>}
      {data?.length === 0 && <Text style={s.lead}>まだグループがありません。先に作成してください。</Text>}
      {data?.map(g => (
        <Pressable key={g.id} style={s.card} onPress={() => setSelected(g)}>
          <Text style={s.cardTitle}>{g.name}</Text>
          <Text style={s.muted}>{g.count}人が参加中</Text>
        </Pressable>
      ))}
    </Page>
  );
}

function Room({ group, nickname, onBack }: { group: Group; nickname: string; onBack: () => void }) {
  const { data, error, load } = usePolling<Detail>(`/groups/${group.id}`);
  const [text, setText] = useState('');

  const send = () =>
    request(`/groups/${group.id}/memos`, { nickname, text })
      .then(() => { setText(''); load(); })
      .catch(e => alert(e.message));

  const members = data?.members ?? [];

  return (
    <Page title={group.name} onBack={onBack}>
      {!!error && <Text style={s.error}>{error}</Text>}
      {members.length < 2 && <Text style={s.waiting}>仲間の参加を待っています…</Text>}
      <View style={s.chips}>
        {members.map(m => <Text key={m.id} style={s.chip}>{m.nickname}</Text>)}
      </View>
      <Input placeholder="メモを書く" value={text} onChangeText={setText} />
      <Button title="送信する" onPress={send} />
      {data?.memos.map(m => (
        // 付箋ふうの表示
        <View key={m.id} style={[s.note, m.nickname === nickname && s.mine]}>
          <Text style={s.muted}>{m.nickname}</Text>
          <Text style={s.noteText}>{m.text}</Text>
        </View>
      ))}
    </Page>
  );
}

const INK = '#1F2547';

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EEF0F8' },
  header: { backgroundColor: INK, padding: 20, paddingTop: 56, gap: 8 },
  back: { color: '#C5CAE9', fontSize: 16 },
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  body: { padding: 20, gap: 14, width: '100%', maxWidth: 520, alignSelf: 'center' },
  lead: { color: INK, fontSize: 17, marginVertical: 12 },
  button: { backgroundColor: '#4453D6', borderRadius: 14, padding: 16, alignItems: 'center' },
  buttonSub: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: INK },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  input: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, fontSize: 16, color: INK },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18, gap: 4 },
  cardTitle: { color: INK, fontSize: 19, fontWeight: '700' },
  muted: { color: '#5F6684', fontSize: 13 },
  error: { color: '#B3261E' },
  waiting: { color: INK, fontSize: 16, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#FFFFFF', color: INK, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20 },
  note: { backgroundColor: '#FFE98A', padding: 14, borderRadius: 4, gap: 4 },
  mine: { backgroundColor: '#BDEBD3' },
  noteText: { color: INK, fontSize: 17 },
});