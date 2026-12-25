export function resolveLanguage(choice='auto',browser=globalThis.navigator?.language) {
  const code=(choice==='auto'?browser:choice)?.toLowerCase?.().split(/[-_]/)[0];
  return ['en','pt','nl'].includes(code)?code:'en';
}
export let lang='en';
export function selectLanguage(choice){
  lang=resolveLanguage(choice);document.documentElement.lang=lang;
}
export function tr(english,...values){
  const copy=lang==='en'?english:strings[english]?.[lang==='nl'?0:1]??english;
  return values.length?copy.replace(/\{(\d+)\}/g,(_,n)=>values[n]??''):copy;
}
export const strings={};
for(const line of `
Crest · Pocket Pet|Crest · Zakvriendje|Crest · Bichinho de bolso
Crest's candy garden|De snoeptuin van Crest|O jardim de doces de Crest
Waking up Crest…|Crest wordt wakker…|Crest está acordando…
Restoring the 3D scene…|De 3D-wereld wordt hersteld…|Restaurando a cena 3D…
Take a photo|Foto maken|Tirar foto
Settings|Instellingen|Configurações
Can I live on your phone?|Mag ik op je telefoon wonen?|Posso morar no seu celular?
Install Crest|Crest installeren|Instalar Crest
Install|Installeren|Instalar
Later|Later|Depois
Crest is installed|Crest is geïnstalleerd|Crest já está instalado
Ready offline|Offline beschikbaar|Pronto para jogar offline
Saving for offline play…|Opslaan voor offline spelen…|Preparando o jogo offline…
Reconnect to save offline|Maak verbinding om offline op te slaan|Conecte-se para salvar o jogo offline
Open Chrome’s ⋮ menu, tap Add to Home screen, then Install.|Open het menu ⋮ van Chrome, tik op Toevoegen aan startscherm en kies Installeren.|No menu ⋮ do Chrome, toque em Adicionar à tela inicial e depois em Instalar.
Download HTML|HTML downloaden|Baixar HTML
One file to play offline|Eén bestand om offline te spelen|Um arquivo para jogar offline
Couldn’t save. Try again online.|Opslaan mislukt. Probeer het online opnieuw.|Não foi possível salvar. Tente de novo com internet.
Finish|Klaar|Sair
Again|Nog eens|De novo
Activities|Activiteiten|Atividades
Back to activities|Terug naar activiteiten|Voltar às atividades
Close dialog|Sluiten|Fechar
Hide controls|Menu verbergen|Ocultar menu
Show controls|Menu tonen|Mostrar menu
Tap to play. Rub to pet, drag up to lift.|Tik om te spelen. Aai of sleep omhoog om op te tillen.|Toque para brincar. Faça carinho ou arraste para cima para levantar.
Candy|Snoepje|Bala
Berry|Aardbei|Morango
Donut|Donut|Donut
Cookie|Koekje|Biscoito
Feed|Voeren|Comida
Play|Spelen|Brincar
Tricks|Trucjes|Truques
Nap|Slapen|Dormir
Dress up|Verkleden|Vestir
Dance|Dansen|Dançar
Wake|Wekken|Acordar
Stop|Stoppen|Parar
None|Geen|Sem nada
Bow|Strik|Laço
Daisy|Madelief|Flor
Beats|Muziek|Fones
Specs|Bril|Óculos
Stars|Sterren|Estrelas
Wave|Zwaai|Acenar
Cheer|Juich|Viva
Beg|Bedel|Pedir
Peekaboo|Kiekeboe|Cadê?
Sneeze|Nies|Espirrar
Stretch|Rek uit|Esticar
Jump|Spring|Pular
Spin|Draai|Girar
Bubbles|Bellen|Bolhas
Catch|Vangen|Bola
Fireflies|Vuurvliegjes|Vagalumes
Echo|Echo|Eco
Cups|Bekers|Copos
Bounce|Stuiter|Saltos
Pairs|Paren|Pares
Cravings|Trek|Lanches
Play catch?|Overgooien?|Vamos jogar bola?
Pop bubbles?|Bellen prikken?|Estourar bolhas?
Find fireflies?|Vuurvliegjes zoeken?|Buscar vagalumes?
Play the drums?|Trommelen?|Tocar bateria?
Find the star?|Sterretje zoeken?|Achar a estrela?
Bounce with me?|Spring je mee?|Pula comigo?
Play pairs?|Zoek je paren mee?|Jogar memória?
Guess my snack?|Raad je mijn hapje?|Adivinha o lanche?
Pick a treat|Kies iets lekkers|Escolha um doce
Play together|Samen spelen|Vamos brincar
Pick a trick|Kies een trucje|Escolha um truque
Pick a song|Kies een liedje|Escolha uma música
Drum solo|Drumsolo|Solo de bateria
Tap to toss or flick the ball|Tik of veeg om te gooien|Toque ou deslize para jogar a bola
Pop together · Tap the sky for more|Prik samen · Tik voor meer bellen|Toque no céu para criar mais bolhas
Guide Crest to a firefly with your finger|Leid Crest naar een vuurvliegje|Guie Crest até um vagalume
Watch the drums, then copy|Kijk en speel het ritme na|Observe e repita o ritmo
Keep an eye on the star|Volg het sterretje|Siga a estrela
Slide the trampoline to catch me|Schuif de trampoline om me te vangen|Mova a cama elástica para me pegar
Find two of a kind|Zoek twee dezelfde|Encontre duas iguais
Guess the treat I’m craving|Raad mijn favoriete hapje|Adivinhe qual doce eu quero
Tap to wake up|Tik om te wekken|Toque para acordar
Tap to add a little bounce|Tik om mee te doen|Toque para entrar no ritmo
Let go for a bouncy landing|Laat los voor een zachte landing|Solte para pousar
Such a good belly rub!|Heerlijk, zo’n aai!|Que carinho bom!
That tickles!|Dat kietelt!|Que cócegas!
Tap the sky to drop a treat|Tik in de lucht voor iets lekkers|Toque no céu para dar um doce
Hold for a cuddle|Houd vast voor een knuffel|Segure para um abraço
Tap a paw for a high five|Tik op een pootje voor een high five|Toque na pata para bater aqui
Rub to pet or drag up to lift|Aai of sleep omhoog om op te tillen|Faça carinho ou arraste para cima
Music|Muziek|Música
Soft background music and dance tunes|Zachte muziek en dansliedjes|Música de fundo e de dança
Tilt & shake|Kantelen en schudden|Inclinar e agitar
Tilt to lean or roll the ball. Shake gently for a spin.|Kantel om te leunen of de bal te rollen. Schud zachtjes voor een draai.|Incline para mover o corpo ou a bola. Agite de leve para girar.
Haptics|Trillingen|Vibração
Tiny taps when you play together|Zachte tikjes tijdens het spelen|Toques suaves ao brincar
Room light|Omgevingslicht|Luz ambiente
Soften the sky in a dark room|Een zachtere lucht in het donker|Suaviza o céu no escuro
Reduced motion|Minder beweging|Reduzir movimento
Gentler movement and fewer sparkles|Rustigere bewegingen en minder glitters|Movimentos suaves e menos brilho
Keep screen awake|Scherm aanhouden|Manter tela ligada
Screen stays on while playing|Scherm blijft aan tijdens het spelen|A tela fica ligada enquanto você brinca
Screen may turn off|Scherm kan uitgaan|A tela pode apagar
Checking screen access…|Toegang controleren…|Verificando acesso…
Chrome couldn’t keep the screen on|Chrome kon het scherm niet aanhouden|O Chrome não conseguiu manter a tela ligada
Unavailable on this device|Niet beschikbaar op dit apparaat|Não disponível neste aparelho
Language|Taal|Idioma
Automatic|Automatisch|Automático
Allow motion to play by tilting.|Sta beweging toe om te kantelen.|Permita o acesso ao movimento para jogar.
Hold your phone comfortably, then tap Recenter.|Houd je telefoon zoals je wilt en tik op Centreren.|Segure o celular e toque em Centralizar.
Waiting for Chrome to allow motion…|Wachten op toestemming van Chrome…|Aguardando permissão do Chrome…
Listening for motion…|Beweging zoeken…|Detectando movimento…
Motion is blocked. Check Chrome’s motion sensor permissions.|Beweging is geblokkeerd. Controleer de sensorrechten in Chrome.|Movimento bloqueado. Verifique a permissão no Chrome.
No movement detected. Check sensor access.|Geen beweging. Controleer de toegang tot sensoren.|Sem movimento. Verifique o acesso aos sensores.
Recenter|Centreren|Centralizar
Allow|Toestaan|Permitir
Retry|Opnieuw|Tentar
Done|Klaar|Pronto
How to play|Zo speel je|Como brincar
Profile & stickers|Profiel en stickers|Perfil e adesivos
Progress stays on this device.|Je voortgang blijft op dit apparaat.|O progresso fica neste aparelho.
Storage is blocked. This visit won’t be saved.|Opslag geblokkeerd. Dit bezoek wordt niet bewaard.|Armazenamento bloqueado. Esta visita não será salva.
Best friends|Beste maatjes|Melhores amigos
Friendship level {0}|Vriendschapsniveau {0}|Nível de amizade {0}
hearts|hartjes|corações
treats eaten|hapjes gegeten|doces comidos
Treats eaten|Hapjes gegeten|Doces comidos
Lv.|Niv.|Nív.
Open profile|Open profiel|Abrir perfil
Pet name|Naam|Nome
Save|Opslaan|Salvar
Sticker book|Stickerboek|Álbum de adesivos
Collected|Verzameld|Colecionado
Hello, {0}!|Hoi, {0}!|Oi, {0}!
Saved to your pictures.|Foto opgeslagen.|Foto salva.
Photo wasn’t saved.|Foto niet opgeslagen.|A foto não foi salva.
Saving…|Opslaan…|Salvando…
Snapshot|Foto|Foto
Snapshot of your pet|Foto van je maatje|Foto do seu bichinho
Retake|Opnieuw|Repetir
Back in the garden|Terug in de tuin|De volta ao jardim
{0} asks to play {1}.|{0} wil {1} spelen.|{0} quer brincar de {1}.
Yum! {0} treats eaten.|Lekker! {0} hapjes gegeten.|Que delícia! {0} doces comidos.
Alien phrasebook|Ruimtetaal|Idioma alienígena
Tap a phrase to hear it.|Tik om de uitspraak te horen.|Toque numa frase para ouvir.
Hello, friend!|Hoi, maatje!|Oi, amigo!
Play with me?|Speel je mee?|Brinca comigo?
Can we play together?|Zullen we samen spelen?|Podemos brincar juntos?
So yummy!|Zo lekker!|Que delícia!
Another treat?|Nog een hapje?|Mais um doce?
I did it!|Het is gelukt!|Consegui!
We did it together!|Samen gelukt!|Conseguimos juntos!
I love you|Ik hou van je|Eu te amo
You’re back!|Je bent terug!|Você voltou!
I miss you|Ik mis je|Sinto sua falta
Good night|Welterusten|Boa noite
Again?|Nog eens?|De novo?
Sweet tooth|Snoepkont|Formiguinha
Eat five treats|Eet vijf hapjes|Coma cinco doces
Snuggle bug|Knuffelkont|Carinho
Give three belly rubs|Geef drie aaitjes|Faça três carinhos
Happy feet|Dansvoetjes|Pés felizes
Finish a dance phrase|Dans acht tellen|Dance oito tempos
Good catch|Goed gevangen|Boa defesa
Play five volleys|Gooi vijf keer over|Rebata cinco vezes
Bubble star|Bellenster|Rei das bolhas
Pop ten bubbles|Prik tien bellen|Estoure dez bolhas
Showtime|Showtijd|Hora do show
Try all eight tricks|Doe alle acht trucjes|Faça os oito truques
Glow buddy|Lichtmaatje|Luzinha
Find eight fireflies|Zoek acht vuurvliegjes|Ache oito vagalumes
Duet|Duet|Dueto
Echo four beats|Herhaal vier slagen|Repita quatro batidas
Star scout|Sterrenzoeker|Explorador
Find three stars|Vind drie sterren|Ache três estrelas
Sky high|Hemelhoog|Lá no alto
Bounce five times|Spring vijf keer|Pule cinco vezes
Snack pal|Smulmaatje|Guloseima
Guess four cravings|Raad vier hapjes|Adivinhe quatro doces
Twins|Tweeling|Gêmeos
Match four pairs|Vind vier paren|Ache quatro pares
Flick the ball or tap to throw|Veeg of tik om te gooien|Deslize ou toque para jogar
Tap or flick to throw again|Tik of veeg om weer te gooien|Toque ou deslize para jogar de novo
Lead the way · Tap a firefly to hop|Tik op een vuurvliegje om te springen|Toque no vagalume para pular
Watch the drums light up|Kijk welke trommels oplichten|Veja os tambores acenderem
Your turn · {0} / {1}|Jij bent · {0} / {1}|Sua vez · {0} / {1}
Let’s hear it together again|Nog een keer samen luisteren|Vamos ouvir de novo
Perfect match!|Helemaal goed!|Acertou tudo!
Follow the star|Volg de ster|Siga a estrela
Watch the shuffle|Volg de bekers|Acompanhe os copos
Where’s the star? Tap a cup|Waar is de ster? Tik op een beker|Onde está a estrela? Toque num copo
You found it!|Gevonden!|Você achou!
There it is! Try again|Daar is hij! Probeer opnieuw|Ali está! Tente de novo
Slide the trampoline under me|Schuif de trampoline onder me|Mova a cama elástica para baixo de mim
Star bonus! · {0} in a row|Sterbonus! · {0} op rij|Bônus de estrela! · {0} em série
Nice catch! · {0} in a row|Mooi! · {0} op rij|Boa! · {0} em série
Soft landing! Tap for another jump|Zacht geland! Tik voor nog een sprong|Que pouso! Toque para pular de novo
Turn over two matching cards|Draai twee dezelfde kaarten om|Vire duas cartas iguais
Psst… try this one|Psst… probeer deze|Psiu… tente esta
All four pairs!|Alle vier gevonden!|Os quatro pares!
You found a pair! · {0} / 4|Een paar! · {0} / 4|Um par! · {0} / 4
Let’s remember those two|Onthoud deze twee|Vamos lembrar dessas duas
Find a matching pair|Zoek een paar|Ache um par
Where’s the other one?|Waar is de andere?|Onde está a outra?
Remember my favorite snack|Onthoud mijn hapje|Lembre do meu doce favorito
Remember the order|Onthoud de volgorde|Lembre da ordem
Feed me in order|Geef ze in de juiste volgorde|Dê os doces na ordem
Tap a plate or drag a snack to me|Tik op een bord of sleep het hapje|Toque no prato ou arraste o doce
Yum! You remembered!|Lekker! Je wist het nog!|Oba! Você lembrou!
What was next?|Wat kwam daarna?|Qual era o próximo?
Take another peek|Kijk nog eens|Olhe de novo
A different one, please|Een andere, graag|Outro, por favor
Mmm…|Mmm…|Humm…
`.trim().split('\n')){
  const [en,nl,pt]=line.split('|');strings[en]=[nl,pt];
}
export const guides=[
  ['paw','Play together','Samen spelen','Brincar juntos','Tap the paw for activities. Tap the toy Crest brings to play.','Tik op het pootje voor het menu. Tik op het speelgoed dat Crest brengt om mee te spelen.','Toque na pata para ver o menu. Toque no brinquedo que Crest trouxer para brincar.'],
  ['sweet','Treats','Lekkernijen','Doces','Tap the sky to drop a treat or choose one under Feed.','Tik in de lucht voor iets lekkers of kies een hapje bij Voeren.','Toque no céu para dar um doce ou escolha um em Comida.'],
  ['paw','Touch & cuddle','Aaien en knuffelen','Carinho e cócegas','Tap a foot for a high five. Tickle it for giggles. Rub the belly for a purr. Drag up to lift or tap twice to jump.','Tik op een voetje voor een high five. Kietel het voor gegiechel. Aai de buik om gespin te horen. Sleep omhoog om op te tillen of tik twee keer voor een sprong.','Toque no pé para bater aqui. Faça cócegas para ouvir risadas ou acaricie a barriga para ouvir um ronronar. Arraste para cima para levantar ou toque duas vezes para pular.'],
  ['dance','Make music','Samen muziek maken','Fazer música','Choose a song under Dance. Tap or swipe along. Pause after a few beats to hear Crest answer.','Kies een liedje bij Dansen. Tik of veeg mee. Pauzeer na een paar tellen om Crest te horen antwoorden.','Escolha uma música em Dançar. Toque ou deslize no ritmo. Faça uma pausa e ouça a resposta de Crest.'],
  ['ball','Catch & bubbles','Vangen en bellen','Bola e bolhas','Flick or tap to throw. Pop bubbles together or tap the sky to make more.','Veeg of tik om te gooien. Prik samen bellen of tik in de lucht voor meer.','Deslize ou toque para jogar a bola. Estoure bolhas ou toque no céu para criar mais.'],
  ['firefly','Fireflies','Vuurvliegjes','Vagalumes','Guide a jump with your finger or tilt to run.','Leid een sprong met je vinger of kantel om te rennen.','Guie o salto com o dedo ou incline para correr.'],
  ['drum','Echo','Echo','Eco','Watch the drums light up, then repeat the rhythm.','Kijk welke trommels oplichten en doe het ritme na.','Veja os tambores acenderem e repita o ritmo.'],
  ['cup','Cups','Bekers','Copos','Follow the star, then tap the cup it’s hiding under.','Volg de ster en tik op de beker waaronder hij zit.','Siga a estrela e toque no copo que a esconde.'],
  ['trampoline','Bounce','Stuiter','Saltos','Slide the trampoline to catch Crest. Bounce off the sides to steer.','Vang Crest met de trampoline. Spring vanaf de rand om te sturen.','Mova a cama elástica para pegar Crest. Use as bordas para mudar de direção.'],
  ['berry','Cravings','Trek','Lanches','Remember the snack. Tap a plate or drag a treat to Crest.','Onthoud het hapje. Tik op een bord of sleep het hapje naar Crest.','Lembre do doce. Toque no prato ou arraste o doce até Crest.'],
  ['cards','Pairs','Paren','Pares','Flip two cards at a time to find the matching pairs.','Draai telkens twee kaarten om en vind de paren.','Vire duas cartas de cada vez para encontrar os pares.'],
  ['tricks','Tricks','Trucjes','Truques','Try Peekaboo, Sneeze and more. Tap a sleepy pet to wake up.','Probeer Kiekeboe, Nies en meer. Tik om je maatje te wekken.','Experimente Cadê?, Espirrar e outros truques. Toque para acordar Crest.'],
  ['star','Phone motion','Beweging','Movimento','Tilt to lean or roll the ball. Shake gently for a spin.','Kantel om te leunen of de bal te rollen. Schud zachtjes voor een draai.','Incline para mover o corpo ou a bola. Agite de leve para girar.'],
  ['heart','Memories','Herinneringen','Lembranças','Tap the name for friendship progress and stickers. The camera saves a photo.','Tik op de naam voor jullie vriendschap en stickers. Maak een foto met de camera.','Toque no nome para ver a amizade e os adesivos. Use a câmera para tirar uma foto.']
];
export function guideEntries(){
  const n=['en','nl','pt'].indexOf(lang);
  return guides.map(row=>[row[0],row[1+n],row[4+n]]);
}
