import { PressQuestion, PressContext } from '../types';

export const PRESS_QUESTIONS: PressQuestion[] = [
  // BIG WIN
  {
    question: 'Herr Trainer, ein beeindruckender Sieg! Was war heute der Schlüssel?',
    context: ['big_win'],
    answers: [
      { text: 'Harte Arbeit im Training zahlt sich aus.', moraleEffect: 5, responseText: 'Bescheiden und professionell — das Team nickt zustimmend.' },
      { text: 'Wir sind hier, um den Titel zu holen!', moraleEffect: 8, responseText: 'Die Mannschaft ist elektrisiert — aber der Druck steigt.' },
      { text: 'Der Gegner hat es uns leicht gemacht.', moraleEffect: -3, responseText: 'Das kommt arrogant rüber. Einige Spieler runzeln die Stirn.' },
    ],
  },
  {
    question: 'Eine Galavorstellung! Kann das Team dieses Niveau halten?',
    context: ['big_win'],
    answers: [
      { text: 'Wir nehmen Spiel für Spiel.', moraleEffect: 4, responseText: 'Solide Antwort. Die Presse ist zufrieden.' },
      { text: 'Absolut, wir sind in Topform!', moraleEffect: 6, responseText: 'Selbstbewusst! Die Fans jubeln.' },
    ],
  },
  // CLOSE WIN
  {
    question: 'Ein knapper Sieg — sind Sie erleichtert?',
    context: ['close_win'],
    answers: [
      { text: 'Drei Punkte sind drei Punkte. Das zählt.', moraleEffect: 4, responseText: 'Pragmatisch. Die Spieler atmen auf.' },
      { text: 'Wir müssen besser werden, das reicht nicht.', moraleEffect: -2, responseText: 'Ehrlich, aber die Stimmung kippt etwas.' },
      { text: 'Mentalität! Diese Mannschaft gibt nie auf!', moraleEffect: 7, responseText: 'Die Kabine feiert — Kämpferherz!' },
    ],
  },
  {
    question: 'Es war eng heute. Wie bewerten Sie die Leistung?',
    context: ['close_win'],
    answers: [
      { text: 'Nicht perfekt, aber der Charakter stimmt.', moraleEffect: 5, responseText: 'Die Mannschaft fühlt sich verstanden.' },
      { text: 'Wir hatten Glück, ehrlich gesagt.', moraleEffect: -4, responseText: 'Zu ehrlich? Die Zweifel wachsen.' },
    ],
  },
  // DRAW
  {
    question: 'Ein Unentschieden — zufrieden oder enttäuscht?',
    context: ['draw'],
    answers: [
      { text: 'Ein Punkt auswärts ist okay. Weiter geht\'s.', moraleEffect: 2, responseText: 'Nüchterne Analyse. Akzeptiert.' },
      { text: 'Wir hätten gewinnen müssen!', moraleEffect: -3, responseText: 'Die Spieler fühlen sich unter Druck gesetzt.' },
      { text: 'Wir haben Charakter gezeigt nach dem Rückstand.', moraleEffect: 5, responseText: 'Positive Sichtweise — das Team nickt.' },
    ],
  },
  {
    question: 'Fehlt Ihrer Mannschaft die Durchschlagskraft?',
    context: ['draw'],
    answers: [
      { text: 'Wir arbeiten daran. Rom wurde auch nicht an einem Tag erbaut.', moraleEffect: 3, responseText: 'Geduldig und gelassen. Respekt.' },
      { text: 'Die Jungs haben alles gegeben. Manchmal passt es einfach nicht.', moraleEffect: 2, responseText: 'Verständnisvoll. Die Stimmung bleibt stabil.' },
    ],
  },
  // LOSS
  {
    question: 'Eine Niederlage. Was ist schiefgelaufen?',
    context: ['loss'],
    answers: [
      { text: 'Wir analysieren das und kommen stärker zurück.', moraleEffect: 4, responseText: 'Professionell. Die Mannschaft glaubt an den Trainer.' },
      { text: 'Der Schiedsrichter hat uns heute nicht geholfen.', moraleEffect: -5, responseText: 'Ausreden? Die Presse ist gnadenlos. Schlechte Schlagzeilen.' },
      { text: 'Ich übernehme die volle Verantwortung.', moraleEffect: 6, responseText: 'Starke Geste! Die Spieler stehen hinter dem Trainer.' },
    ],
  },
  {
    question: 'Die Fans sind enttäuscht. Was sagen Sie denen?',
    context: ['loss'],
    answers: [
      { text: 'Sie haben jedes Recht, enttäuscht zu sein. Wir auch.', moraleEffect: 3, responseText: 'Ehrlich und empathisch. Das kommt gut an.' },
      { text: 'Die Fans müssen Geduld haben.', moraleEffect: -2, responseText: 'Das klingt nach Belehrung. Gemischte Reaktionen.' },
      { text: 'Wir werden uns das nächste Spiel zurückholen!', moraleEffect: 5, responseText: 'Kampfansage! Die Motivation steigt.' },
    ],
  },
  // BIG LOSS
  {
    question: 'Eine Demütigung. Wie erklären Sie diese Leistung?',
    context: ['big_loss'],
    answers: [
      { text: 'Das war inakzeptabel. Jeder muss sich hinterfragen.', moraleEffect: 2, responseText: 'Harte Worte, aber nötig. Einige nicken betroffen.' },
      { text: 'Es gibt keine Ausreden. Punkt.', moraleEffect: 4, responseText: 'Kurz und ehrlich. Die Mannschaft respektiert das.' },
      { text: 'Solche Tage passieren. Wir stehen wieder auf.', moraleEffect: -1, responseText: 'Zu locker? Nach so einer Klatsche?' },
    ],
  },
  {
    question: 'Stehen Sie als Trainer zur Disposition?',
    context: ['big_loss'],
    answers: [
      { text: 'Ich bin der Richtige, diese Mannschaft zu führen.', moraleEffect: 5, responseText: 'Selbstbewusst! Die Spieler brauchen genau das jetzt.' },
      { text: 'Das müssen andere beurteilen. Ich mache meinen Job.', moraleEffect: 0, responseText: 'Ausweichend. Die Unsicherheit bleibt.' },
    ],
  },
  // PENALTY WIN
  {
    question: 'Elfmeterkrimi! Wie haben Sie das durchgestanden?',
    context: ['penalty_win'],
    answers: [
      { text: 'Ich hatte volles Vertrauen in meine Spieler.', moraleEffect: 7, responseText: 'Das stärkt den Zusammenhalt enorm!' },
      { text: 'Elfmeterschießen ist Lotterie. Heute hatten wir Glück.', moraleEffect: 1, responseText: 'Nüchtern, aber die Freude ist gedämpft.' },
    ],
  },
  // PENALTY LOSS
  {
    question: 'Ausgeschieden im Elfmeterschießen. Was überwiegt — Stolz oder Trauer?',
    context: ['penalty_loss'],
    answers: [
      { text: 'Die Jungs haben alles gegeben. Ich bin stolz.', moraleEffect: 5, responseText: 'Tröstende Worte. Die Mannschaft hält zusammen.' },
      { text: 'Elfmeter muss man halt treffen. So einfach ist das.', moraleEffect: -6, responseText: 'Brutal ehrlich. Die Schützen sind am Boden zerstört.' },
      { text: 'So nah dran... das tut weh. Aber wir können erhobenen Hauptes gehen.', moraleEffect: 3, responseText: 'Emotionale Worte. Tränen, aber auch Zusammenhalt.' },
    ],
  },
  // GENERAL (can appear in any context)
  {
    question: 'Wie schätzen Sie die Turnierchancen Ihres Teams ein?',
    context: ['big_win', 'close_win', 'draw'],
    answers: [
      { text: 'Wir wollen so weit kommen wie möglich.', moraleEffect: 2, responseText: 'Diplomatisch. Niemand ist überrascht.' },
      { text: 'Wir sind hier, um Weltmeister zu werden!', moraleEffect: 6, responseText: 'Mutig! Die Mannschaft spürt die Ambitionen.' },
      { text: 'Erstmal das nächste Spiel gewinnen.', moraleEffect: 3, responseText: 'Step by step. Solider Ansatz.' },
    ],
  },
  {
    question: 'Werden Sie die Aufstellung für das nächste Spiel verändern?',
    context: ['big_win', 'close_win', 'draw', 'loss', 'big_loss'],
    answers: [
      { text: 'Never change a winning team!', moraleEffect: 3, responseText: 'Die Stammspieler freuen sich, die Bank weniger.' },
      { text: 'Jeder muss sich seinen Platz verdienen.', moraleEffect: 1, responseText: 'Wettbewerb im Kader — das hält alle wach.' },
      { text: 'Ich habe 23 Weltklasse-Spieler. Mal sehen.', moraleEffect: 4, responseText: 'Diplomatisch und motivierend für den gesamten Kader.' },
    ],
  },
  {
    question: 'Die Stimmung im Team — wie ist sie?',
    context: ['big_win', 'close_win', 'draw', 'loss'],
    answers: [
      { text: 'Hervorragend. Der Zusammenhalt ist unser größtes Plus.', moraleEffect: 5, responseText: 'Das stärkt das Wir-Gefühl.' },
      { text: 'Wir sind fokussiert. Keine Zeit für Emotionen.', moraleEffect: 0, responseText: 'Kühl und professionell. Gemischte Gefühle.' },
    ],
  },
];

export function selectPressQuestion(
  playerGoals: number,
  opponentGoals: number,
  hasPenalties: boolean,
  playerWon: boolean,
): PressQuestion {
  let context: PressContext;

  if (hasPenalties) {
    context = playerWon ? 'penalty_win' : 'penalty_loss';
  } else if (playerWon) {
    context = (playerGoals - opponentGoals) >= 3 ? 'big_win' : (playerGoals - opponentGoals) === 1 ? 'close_win' : 'big_win';
  } else if (playerGoals === opponentGoals) {
    context = 'draw';
  } else {
    context = (opponentGoals - playerGoals) >= 3 ? 'big_loss' : 'loss';
  }

  const matching = PRESS_QUESTIONS.filter(q => q.context.includes(context));
  return matching[Math.floor(Math.random() * matching.length)] ?? PRESS_QUESTIONS[0];
}
