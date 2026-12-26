export function resolveLanguage(choice='auto',browser=globalThis.navigator?.language) {
  const code=(choice==='auto'?browser:choice)?.toLowerCase?.().split(/[-_]/)[0];
  // All Portuguese preferences, including existing 'pt' saves, use Portugal.
  return code==='pt'?'pt-PT':code==='nl'?'nl':'en';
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
Crest's candy garden|De snoeptuin van Crest|O jardim de doces do Crest
Waking up Crest…|Crest wordt wakker…|O Crest está a acordar…
Restoring the 3D scene…|De 3D-wereld wordt hersteld…|A repor o cenário 3D…
Take a photo|Foto maken|Tirar uma fotografia
Settings|Instellingen|Definições
Together|Samen|Juntos
Star Relay|Sterrenrace|Estafeta de estrelas
See your friend’s Crest live and play Star Relay together.|Zie de Crest van je vriendje live en speel samen de Sterrenrace.|Vê o Crest de um amigo em direto e joguem juntos à Estafeta de estrelas.
Show code|Code tonen|Mostrar código
Scan QR|QR scannen|Ler QR
Or enter their code|Of vul de code van je vriendje in|Ou introduz o código do teu amigo
Join|Meedoen|Entrar
Only your Crests and game sounds are shared. Your microphone stays off.|Je deelt alleen jullie Crests en spelgeluiden. Je microfoon blijft uit.|Só partilham os vossos Crests e os sons do jogo. O microfone fica desligado.
Scan this with the other phone or enter the code in Together.|Scan dit met de andere telefoon of voer de code in bij Samen.|Lê o QR com o outro telemóvel ou introduz o código em Juntos.
Only share this code with a friend.|Deel de code alleen met een vriendje.|Partilha o código apenas com um amigo.
Still here! Tap Join again on the other phone.|Ik ben er nog! Tik op de andere telefoon weer op Meedoen.|Ainda cá estou! Toca outra vez em Entrar no outro telemóvel.
A friend is here!|Er is een vriendje!|Chegou um amigo!
Waiting for your friend…|Wachten op je vriendje…|À espera do teu amigo…
Check that these four characters match on both phones.|Controleer of deze vier tekens op beide telefoons gelijk zijn.|Confirma se estes quatro caracteres são iguais nos dois telemóveis.
Decline|Weigeren|Recusar
Let them in|Toelaten|Aceitar
Opening a connection…|Verbinding maken…|A iniciar a ligação…
Connecting the phones…|Telefoons verbinden…|A ligar os telemóveis…
Connecting the gardens…|Tuinen verbinden…|A ligar os jardins…
Trying an encrypted relay…|Versleutelde omweg proberen…|A tentar uma ligação indireta encriptada…
Metered can see network addresses, but can’t read the encrypted call.|Metered ziet netwerkadressen, maar kan het versleutelde gesprek niet volgen.|A Metered vê os endereços de rede, mas não consegue aceder ao conteúdo da chamada encriptada.
Keep both games open.|Laat het spel op beide telefoons open.|Mantém o jogo aberto nos dois telemóveis.
Centre the QR code in the square.|Houd de QR-code midden in het vak.|Centra o código QR no quadrado.
Enter code|Code invoeren|Introduzir código
That code isn’t active. Ask for a new one.|Die code is niet actief. Vraag een nieuwe.|Esse código já não está ativo. Pede outro.
The connection was lost. Try joining again.|De verbinding is verbroken. Probeer opnieuw mee te doen.|A ligação foi interrompida. Tenta entrar outra vez.
This phone is offline. Reconnect and try again.|Deze telefoon is offline. Maak verbinding en probeer het opnieuw.|Este telemóvel está sem Internet. Volta a ligar-te e tenta de novo.
Couldn’t reach the pairing service. Try again in a moment.|De koppelservice is niet bereikbaar. Probeer het zo nog eens.|Não foi possível contactar o serviço de emparelhamento. Tenta novamente daqui a pouco.
No route between the phones. Try the same Wi-Fi or a hotspot, then tap Join.|De telefoons vinden elkaar niet. Probeer dezelfde wifi of een hotspot en tik op Meedoen.|Não foi possível ligar os telemóveis. Usem a mesma rede Wi-Fi ou um ponto de acesso e toca em Entrar.
The gardens couldn’t start. Open Together on both phones and try a fresh code.|De tuinen konden niet starten. Open Samen op beide telefoons en probeer een nieuwe code.|Não foi possível abrir os jardins. Abram Juntos nos dois telemóveis e experimentem um novo código.
Your friend declined.|Je vriendje heeft geweigerd.|O teu amigo recusou.
The code expired. Try a new one.|De code is verlopen. Probeer een nieuwe.|O código expirou. Experimenta um novo.
Camera unavailable. Enter the code instead.|Camera niet beschikbaar. Vul de code in.|A câmara não está disponível. Introduz o código.
Enlarge garden|Tuin vergroten|Ampliar o jardim
Shrink garden|Tuin verkleinen|Reduzir o jardim
Play Star Relay?|Samen Sterrenrace spelen?|Jogamos à Estafeta de estrelas?
Take turns throwing a star through rings and catching it. Make 12 catches together!|Gooi de ster om de beurt door een ring en vang hem op. Vang hem samen 12 keer!|À vez, lancem uma estrela por um aro e apanhem-na. Tentem apanhá-la 12 vezes em equipa!
Cancel|Annuleren|Cancelar
Wide basket|Brede mand|Cesto largo
Catch farther from the centre.|Vang de ster ook verder van het midden.|Apanha a estrela mais longe do centro.
Quiet skies|Rustige lucht|Céu tranquilo
Slow the rings, star and wind.|Vertraag de ringen, de ster en de wind.|Abranda os aros, a estrela e o vento.
Stardust|Sterrenstof|Pó de estrelas
Earn 50% more points.|Verdien 50% meer punten.|Ganhem mais 50% de pontos.
Sea breeze|Zeebries|Brisa do mar
Aurora|Poollicht|Aurora
{0} hearts|{0} hartjes|{0} corações
Over to you!|Nu jij!|Agora tu!
Aim at a ring, then let go|Mik op een ring en laat los|Aponta para um aro e larga
Slide to catch the star|Schuif om de ster te vangen|Desliza para apanhar a estrela
Mint restores a heart · Gold doubles points|Groen geeft een hartje · Goud telt dubbel|Verde dá um coração · Ouro duplica os pontos
Drag anywhere to move|Sleep waar je maar wilt|Arrasta o dedo em qualquer lado
Perfect catch!|Perfect gevangen!|Em cheio!
Nice catch!|Mooi gevangen!|Boa, apanhaste-a!
So close!|Bijna!|Quase!
Aim through a ring!|Mik door een ring!|Acerta num aro!
{0} in a row!|{0} op rij!|{0} seguidas!
You lit up the sky!|Jullie laten de hemel stralen!|Iluminaram o céu!
One more flight?|Nog eens gooien?|Mais uma volta?
{0} catches · {1} points|{0} gevangen · {1} punten|{0} apanhadas · {1} pontos
Best score on this phone · {0}|Record op deze telefoon · {0}|Recorde neste telemóvel · {0}
Choose a gift for both Crests|Kies een cadeau voor beide Crests|Escolhe um presente para os dois Crests
Your friend is choosing a gift…|Je vriendje kiest een cadeau…|O teu amigo está a escolher um presente…
Can I live on your phone?|Mag ik op je telefoon wonen?|Posso viver no teu telemóvel?
Take me home! Can we play offline?|Neem me mee! Spelen we offline?|Leva-me contigo! Jogamos sem Internet?
My update is ready! Reload with me?|Mijn update is klaar! Samen herladen?|A minha atualização está pronta! Recarregamos?
Install Crest|Crest installeren|Instalar o Crest
Install|Installeren|Instalar
Later|Later|Mais tarde
I found an update! Try it with me?|Ik heb een update! Samen proberen?|Encontrei uma atualização! Experimentamos?
Update ready|Update klaar|Atualização pronta
Reload|Herladen|Recarregar
Reload to play the new version|Herlaad om de nieuwe versie te spelen|Recarrega para jogares a nova versão
Crest is installed|Crest is geïnstalleerd|O Crest está instalado
Ready offline|Offline beschikbaar|Pronto para jogar sem Internet
Saving for offline play…|Opslaan voor offline spelen…|A guardar para jogares sem Internet…
Reconnect to save offline|Maak verbinding om offline op te slaan|Liga-te à Internet para guardar o jogo
Open Chrome’s ⋮ menu, tap Add to Home screen, then Install.|Open het menu ⋮ van Chrome, tik op Toevoegen aan startscherm en kies Installeren.|No Chrome, abre o menu ⋮, toca em «Adicionar ao ecrã principal» e escolhe «Instalar».
Download HTML|HTML downloaden|Transferir HTML
One file to play offline|Eén bestand om offline te spelen|Um ficheiro para jogar sem Internet
Couldn’t save. Try again online.|Opslaan mislukt. Probeer het online opnieuw.|Não foi possível guardar. Volta a tentar com ligação à Internet.
Finish|Klaar|Sair
Again|Nog eens|Repetir
Activities|Activiteiten|Atividades
Back to activities|Terug naar activiteiten|Voltar às atividades
Close dialog|Sluiten|Fechar
Hide controls|Menu verbergen|Esconder o menu
Show controls|Menu tonen|Mostrar o menu
Tap to play. Rub to pet, drag up to lift.|Tik om te spelen. Aai of sleep omhoog om op te tillen.|Toca para brincar. Faz-me festinhas ou arrasta-me para cima para me pegares ao colo.
Candy|Snoepje|Rebuçado
Berry|Aardbei|Morango
Donut|Donut|Donut
Cookie|Koekje|Bolacha
Feed|Voeren|Dar comida
Play|Spelen|Brincar
Tricks|Trucjes|Truques
Call|Bellen|Ligar
Call a friend|Bel een vriendje|Ligar a um amigo
Hang up|Ophangen|Desligar
{0} is calling {1}.|{0} belt {1}.|O {0} está a ligar para {1}.
Call ended.|Gesprek beëindigd.|Chamada terminada.
Nap|Slapen|Dormir
Dress up|Verkleden|Vestir
Body|Lijfje|Corpo
Horns|Hoorns|Chifres
Pads|Zooltjes|Patinhas
Extras|Extra’s|Extras
Christmas|Kerst|Natal
Everyday|Gewoon|Dia a dia
Santa hat|Kerstmuts|Gorro do Pai Natal
Reindeer|Rendier|Rena
Elf hat|Elfenmuts|Gorro de duende
Holly|Hulst|Azevinho
Snowflakes|Sneeuwvlokken|Flocos de neve
6 Dec – 6 Jan|6 dec – 6 jan|6 dez – 6 jan
Reset look|Oorspronkelijk uiterlijk|Aspeto original
Surprise me|Verras me|Surpreende-me
Horn color|Kleur van de hoorns|Cor dos chifres
Pad color|Kleur van de zooltjes|Cor das almofadinhas
Body color|Kleur van het lijfje|Cor do corpo
Lagoon|Lagune|Lagoa
Ocean|Oceaan|Oceano
Lilac|Lila|Lilás
Blossom|Bloesem|Flor de cerejeira
Apricot|Abrikoos|Alperce
Honey|Honing|Mel
Pistachio|Pistache|Pistácio
Marshmallow|Marshmallow|Marshmallow
Cocoa|Cacao|Cacau
Twilight|Schemering|Crepúsculo
Mint|Munt|Menta
Vanilla|Vanille|Baunilha
Rose|Roze|Rosa
Cherry|Kers|Cereja
Classic|Klassiek|Clássico
No horns|Geen hoorns|Sem chifres
Twin horns|Twee hoorns|Dois chifres
Unicorn|Eenhoorn|Unicórnio
Antennae|Voelsprieten|Antenas
Bunny|Konijn|Coelho
Beans|Boontjes|Feijões
Heart|Hart|Coração
Star|Ster|Estrela
Flower|Bloem|Flor
Moon|Maan|Lua
Spark|Vonkje|Faísca
Save icon|Icoon opslaan|Guardar ícone
Crest’s icon|Icoon van Crest|Ícone do Crest
Dance|Dansen|Dançar
Wake|Wekken|Acordar
Stop|Stoppen|Parar
None|Geen|Nada
Bow|Strik|Laço
Daisy|Madelief|Flor
Beats|Muziek|Auscultadores
Specs|Bril|Óculos
Stars|Sterren|Estrelas
Wave|Zwaai|Acenar
Cheer|Juich|Viva!
Beg|Bedel|Pedir
Peekaboo|Kiekeboe|Cu-cu!
Sneeze|Nies|Espirrar
Stretch|Rek uit|Esticar
Jump|Spring|Saltar
Spin|Draai|Rodar
Bubbles|Bellen|Bolhas
Catch|Vangen|Bola
Fireflies|Vuurvliegjes|Pirilampos
Echo|Echo|Eco
Cups|Bekers|Copos
Bounce|Stuiter|Saltos
Pairs|Paren|Pares
Cravings|Trek|Petiscos
Bubble Bath|Schuimbad|Banho de espuma
Bath time?|In bad?|Vamos tomar banho?
Wash|Wassen|Lavar
Style|Kapsel|Pentear
Rinse|Spoelen|Passar por água
Tap a tool to pick it up|Tik op een hulpmiddel|Toca num utensílio para o usar
Wash first to make foam|Maak eerst schuim met de spons|Usa a esponja para fazer espuma
Rub Crest to make bubbles|Wrijf over Crest voor schuim|Esfrega o Crest para fazer espuma
Tap the foam or swipe to style|Tik of veeg voor een schuimkapsel|Toca ou desliza na espuma para a pentear
Choose Style or Rinse|Kies Kapsel of Spoelen|Escolhe Pentear ou Passar por água
Move the shower over the foam|Beweeg de douche over het schuim|Passa o chuveiro pela espuma
Squeaky clean! Wash again?|Lekker schoon! Nog een keer?|Que cheirinho! Outro banho?
Bubble buddy|Badmaatje|Amigo da espuma
Finish a bubble bath|Neem een schuimbad|Dá um banho de espuma
Play catch?|Overgooien?|Jogamos à bola?
Pop bubbles?|Bellen prikken?|Rebentamos bolhas?
Find fireflies?|Vuurvliegjes zoeken?|Procuramos pirilampos?
Play the drums?|Trommelen?|Tocamos bateria?
Find the star?|Sterretje zoeken?|Procuramos a estrela?
Bounce with me?|Spring je mee?|Saltas comigo?
Play pairs?|Zoek je paren mee?|Jogamos aos pares?
Guess my snack?|Raad je mijn hapje?|Adivinhas o meu petisco?
Pick a treat|Kies iets lekkers|Escolhe uma guloseima
Play together|Samen spelen|Vamos brincar!
Pick a trick|Kies een trucje|Escolhe um truque
Pick a song|Kies een liedje|Escolhe uma música
Sing|Zingen|Cantar
Next song|Volgend liedje|Música seguinte
Previous song|Vorig liedje|Música anterior
Tap to sing or hold a note|Tik om te zingen of houd een noot aan|Toca para cantar ou mantém o dedo para prolongar a nota
Drum solo|Drumsolo|Solo de bateria
Tap to toss or flick the ball|Tik of veeg om te gooien|Toca ou desliza o dedo para lançar a bola
Pop together · Tap the sky for more|Prik samen · Tik voor meer bellen|Rebenta as bolhas comigo! Toca no céu para fazer mais
Guide Crest to a firefly with your finger|Leid Crest naar een vuurvliegje|Guia o Crest até um pirilampo com o dedo
Watch the drums, then copy|Kijk en speel het ritme na|Vê os tambores e repete o ritmo
Keep an eye on the star|Volg het sterretje|Não percas a estrela de vista
Slide the trampoline to catch me|Schuif de trampoline om me te vangen|Move o trampolim para me apanhares
Find two of a kind|Zoek twee dezelfde|Encontra duas cartas iguais
Guess the treat I’m craving|Raad mijn favoriete hapje|Adivinha o que me apetece comer
Tap to wake up|Tik om te wekken|Toca para me acordares
Tap to add a little bounce|Tik om mee te doen|Toca ao ritmo da música
Let go for a bouncy landing|Laat los voor een zachte landing|Larga-me para eu saltitar
Such a good belly rub!|Heerlijk, zo’n aai!|Que boas festinhas na barriga!
That tickles!|Dat kietelt!|Isso faz cócegas!
Tap the sky to drop a treat|Tik in de lucht voor iets lekkers|Toca no céu para me dares um doce
Hold for a cuddle|Houd vast voor een knuffel|Mantém o dedo no ecrã para um abraço
Tap a paw for a high five|Tik op een pootje voor een high five|Toca na patinha para dar mais cinco!
Rub to pet or drag up to lift|Aai of sleep omhoog om op te tillen|Faz-me festinhas ou arrasta-me para cima
Music|Muziek|Música
Guitar track|Gitaarmuziek|Faixa de guitarra
Choose a Crest guitar MP3|Kies een gitaar-mp3 voor Crest|Escolhe um MP3 de guitarra do Crest
{0} · On this device|{0} · Op dit toestel|{0} · Neste dispositivo
Choose|Kiezen|Escolher
Reset|Herstel|Repor
Choose a Crest MP3 with guitar cues.|Kies een Crest-mp3 met gitaarinstructies.|Escolhe um MP3 do Crest com indicações de guitarra.
Couldn’t save the track on this device.|Het nummer kon niet op dit toestel worden opgeslagen.|Não foi possível guardar a faixa neste dispositivo.
Background music, dancing and singing|Achtergrondmuziek, dansen en zingen|Música de fundo, dança e canto
Tilt & shake|Kantelen en schudden|Inclinar e abanar
Tilt to slide or roll the ball. Turn upside down for a back roll. Shake gently for stars and giggles.|Kantel om te glijden of de bal te rollen. Houd je telefoon ondersteboven en Crest rolt op zijn rug. Schud zachtjes voor sterretjes en gegiechel.|Inclina o telemóvel para o Crest deslizar ou para fazeres rolar a bola. Vira-o de pernas para o ar e o Crest deita-se de costas. Abana-o de leve para veres estrelinhas e ouvires o Crest rir.
Haptics|Trillingen|Vibração
Tiny taps when you play together|Zachte tikjes tijdens het spelen|Pequenas vibrações enquanto brincam
Hand sensor|Handsensor|Sensor de proximidade
Play Peekaboo by covering the sensor. Room light can also soften the sky.|Bedek de sensor voor kiekeboe. Bij weinig licht wordt de lucht ook zachter.|Cobre o sensor para brincar ao cu-cu. Com pouca luz, o céu também pode ficar mais suave.
Reduced motion|Minder beweging|Reduzir o movimento
Gentler movement and fewer sparkles|Rustigere bewegingen en minder glitters|Movimentos mais suaves e menos brilhos
Keep screen awake|Scherm aanhouden|Manter o ecrã ligado
Screen stays on while playing|Scherm blijft aan tijdens het spelen|O ecrã fica ligado enquanto brincas
Screen may turn off|Scherm kan uitgaan|O ecrã pode desligar-se
Checking screen access…|Toegang controleren…|A verificar as permissões…
Chrome couldn’t keep the screen on|Chrome kon het scherm niet aanhouden|O Chrome não conseguiu manter o ecrã ligado
Unavailable on this device|Niet beschikbaar op dit apparaat|Indisponível neste dispositivo
Language|Taal|Idioma
Automatic|Automatisch|Automático
Allow motion to play by tilting.|Sta beweging toe om te kantelen.|Permite o acesso aos sensores para jogares com a inclinação do telemóvel.
Hold your phone comfortably, then tap Recenter.|Houd je telefoon zoals je wilt en tik op Centreren.|Segura o telemóvel como preferires e toca em «Recentrar».
Waiting for Chrome to allow motion…|Wachten op toestemming van Chrome…|A aguardar autorização do Chrome…
Listening for motion…|Beweging zoeken…|A detetar movimento…
Motion is blocked. Check Chrome’s motion sensor permissions.|Beweging is geblokkeerd. Controleer de sensorrechten in Chrome.|Acesso bloqueado. Verifica as permissões dos sensores de movimento no Chrome.
No movement detected. Check sensor access.|Geen beweging. Controleer de toegang tot sensoren.|Não foi detetado movimento. Verifica o acesso aos sensores.
Recenter|Centreren|Recentrar
Allow|Toestaan|Permitir
Retry|Opnieuw|Tentar de novo
Done|Klaar|Feito
How to play|Zo speel je|Como jogar
Profile & stickers|Profiel en stickers|Perfil e autocolantes
Progress stays on this device.|Je voortgang blijft op dit apparaat.|O teu progresso fica guardado neste dispositivo.
Storage is blocked. This visit won’t be saved.|Opslag geblokkeerd. Dit bezoek wordt niet bewaard.|O armazenamento está bloqueado. O teu progresso não será guardado.
Best friends|Beste maatjes|Melhores amigos
Friendship level {0}|Vriendschapsniveau {0}|Nível de amizade {0}
hearts|hartjes|corações
treats eaten|hapjes gegeten|doces comidos
Treats eaten|Hapjes gegeten|Doces comidos
Lv.|Niv.|Nív.
Open profile|Open profiel|Abrir o perfil
Pet name|Naam|Nome
Save|Opslaan|Guardar
Sticker book|Stickerboek|Álbum de autocolantes
Collected|Verzameld|Já tens!
Hello, {0}!|Hoi, {0}!|Olá, {0}!
Saved to your pictures.|Foto opgeslagen.|Fotografia guardada na galeria.
Photo wasn’t saved.|Foto niet opgeslagen.|Não foi possível guardar a fotografia.
Saving…|Opslaan…|A guardar…
Camera|Camera|Câmara
Snapshot|Foto|Fotografia
Selfie|Selfie|Selfie
Selfie with Crest|Selfie met Crest|Selfie com o Crest
Your selfie|Je selfie|A tua selfie
Starting camera…|Camera starten…|A ligar a câmara…
Only on this device|Alleen op dit apparaat|Só neste dispositivo
Choose a pose|Kies een pose|Escolhe uma pose
Plush hug|Knuffel|Peluche
Hooray|Hoera|Viva
Big smile|Brede lach|Sorriso
Drag to move · Pinch to resize|Sleep om te bewegen · Knijp om te zoomen|Arrasta para mover · Ajusta com dois dedos
Move Crest|Verplaats Crest|Move o Crest
Auto|Auto|Auto
Find a spot for Crest|Zoek een plekje voor Crest|Encontrar um lugar para o Crest
Timer|Timer|Temporizador
3-second timer|Timer van 3 seconden|Temporizador de 3 segundos
Cancel timer|Timer stoppen|Cancelar temporizador
Take selfie|Selfie maken|Tirar selfie
Saving your selfie…|Selfie opslaan…|A guardar a selfie…
Camera paused. Tap to start again.|Camera gepauzeerd. Tik om opnieuw te starten.|Câmara em pausa. Toca para recomeçar.
Allow camera access in Chrome’s site settings, then try again.|Geef Chrome toegang tot de camera via de site-instellingen en probeer het opnieuw.|Permite o acesso à câmara nas definições do site no Chrome e tenta de novo.
Close other apps using your camera and try again.|Sluit andere apps die de camera gebruiken en probeer het opnieuw.|Fecha as outras aplicações que usam a câmara e tenta de novo.
Open Crest in Chrome over HTTPS to use the camera.|Open Crest in Chrome via HTTPS om de camera te gebruiken.|Abre o Crest no Chrome através de HTTPS para usares a câmara.
No camera found on this device.|Geen camera gevonden op dit apparaat.|Não foi encontrada nenhuma câmara neste dispositivo.
Couldn’t open the camera. Try again.|Kan de camera niet openen. Probeer het opnieuw.|Não foi possível ligar a câmara. Tenta de novo.
Drag Crest into the picture|Sleep Crest in beeld|Arrasta o Crest para a fotografia
Preparing your photo…|Foto voorbereiden…|A preparar a fotografia…
Download started|Download gestart|Transferência iniciada
Snapshot of your pet|Foto van je maatje|Fotografia do teu bichinho
Retake|Opnieuw|Repetir
Back in the garden|Terug in de tuin|De volta ao jardim
{0} asks to play {1}.|{0} wil {1} spelen.|{0} quer jogar contigo. Que tal {1}?
Yum! {0} treats eaten.|Lekker! {0} hapjes gegeten.|Que bom! Já comi {0} doces.
Alien phrasebook|Ruimtetaal|A língua do Crest
Tap a phrase to hear it.|Tik om de uitspraak te horen.|Toca numa frase para a ouvires.
Hello, friend!|Hoi, maatje!|Olá, amiguinho!
Play with me?|Speel je mee?|Brincas comigo?
Can we play together?|Zullen we samen spelen?|Podemos brincar juntos?
So yummy!|Zo lekker!|Que delícia!
Thank you!|Dank je wel!|Obrigado!
My favorite!|Mijn favoriet!|O meu preferido!
Another treat?|Nog een hapje?|Mais um docinho?
I did it!|Het is gelukt!|Consegui!
We did it together!|Samen gelukt!|Conseguimos juntos!
I love you|Ik hou van je|Adoro-te
You’re back!|Je bent terug!|Voltaste!
Good night|Welterusten|Boa noite
Again?|Nog eens?|Outra vez?
Sweet tooth|Snoepkont|Guloso
Eat five treats|Eet vijf hapjes|Dá-me cinco doces
Snuggle bug|Knuffelkont|Mimalho
Give three belly rubs|Geef drie aaitjes|Faz-me festinhas na barriga três vezes
Happy feet|Dansvoetjes|Pés de dança
Finish a dance phrase|Dans acht tellen|Dança oito tempos
Good catch|Goed gevangen|Bem apanhada!
Play five volleys|Gooi vijf keer over|Passa a bola cinco vezes
Bubble star|Bellenster|Rei das bolhas
Pop ten bubbles|Prik tien bellen|Rebenta dez bolhas
Showtime|Showtijd|Que artista!
Try all eight tricks|Doe alle acht trucjes|Experimenta os oito truques
Glow buddy|Lichtmaatje|Luzinha
Find eight fireflies|Zoek acht vuurvliegjes|Encontra oito pirilampos
Duet|Duet|Dueto
Echo four beats|Herhaal vier slagen|Repete quatro batidas
Star scout|Sterrenzoeker|À procura de estrelas
Find three stars|Vind drie sterren|Encontra três estrelas
Sky high|Hemelhoog|Até ao céu
Bounce five times|Spring vijf keer|Dá cinco saltos
Snack pal|Smulmaatje|Bom garfo
Guess four cravings|Raad vier hapjes|Adivinha quatro petiscos
Twins|Tweeling|Gémeos
Match four pairs|Vind vier paren|Encontra quatro pares
Flick the ball or tap to throw|Veeg of tik om te gooien|Toca ou desliza o dedo para lançar a bola
Tap or flick to throw again|Tik of veeg om weer te gooien|Toca ou desliza o dedo para voltar a lançar
Lead the way · Tap a firefly to hop|Tik op een vuurvliegje om te springen|Toca num pirilampo para eu saltar
Watch the drums light up|Kijk welke trommels oplichten|Vê que tambores se iluminam
Your turn · {0} / {1}|Jij bent · {0} / {1}|É a tua vez · {0} / {1}
Let’s hear it together again|Nog een keer samen luisteren|Vamos ouvir outra vez
Perfect match!|Helemaal goed!|Acertaste em tudo!
Follow the star|Volg de ster|Segue a estrela
Watch the shuffle|Volg de bekers|Segue os copos com atenção
Where’s the star? Tap a cup|Waar is de ster? Tik op een beker|Onde está a estrela? Toca num copo
You found it!|Gevonden!|Encontraste-a!
There it is! Try again|Daar is hij! Probeer opnieuw|Está ali! Tenta outra vez
Slide the trampoline under me|Schuif de trampoline onder me|Põe o trampolim por baixo de mim
Star bonus! · {0} in a row|Sterbonus! · {0} op rij|Bónus de estrela! · {0} de seguida
Nice catch! · {0} in a row|Mooi! · {0} op rij|Boa! · {0} de seguida
Soft landing! Tap for another jump|Zacht geland! Tik voor nog een sprong|Que aterragem! Toca para eu saltar outra vez
Turn over two matching cards|Draai twee dezelfde kaarten om|Vira duas cartas iguais
Psst… try this one|Psst… probeer deze|Pssst… experimenta esta
All four pairs!|Alle vier gevonden!|Encontraste os quatro pares!
You found a pair! · {0} / 4|Een paar! · {0} / 4|Encontraste um par! · {0} / 4
Let’s remember those two|Onthoud deze twee|Vamos decorar estas duas
Find a matching pair|Zoek een paar|Encontra um par
Where’s the other one?|Waar is de andere?|Onde está a outra?
Remember my favorite snack|Onthoud mijn hapje|Decora o meu petisco preferido
Remember the order|Onthoud de volgorde|Decora a ordem
Feed me in order|Geef ze in de juiste volgorde|Dá-me os doces pela ordem certa
Tap a plate or drag a snack to me|Tik op een bord of sleep het hapje|Toca num prato ou arrasta um doce até mim
Yum! You remembered!|Lekker! Je wist het nog!|Que bom! Lembraste-te!
What was next?|Wat kwam daarna?|O que vinha a seguir?
Take another peek|Kijk nog eens|Espreita outra vez
A different one, please|Een andere, graag|Outro, por favor
Mmm…|Mmm…|Humm…
treat eaten|hapje gegeten|doce comido
Yum! One treat eaten.|Lekker! Eén hapje gegeten.|Que bom! Já comi um doce.
Crest needs WebGL 2. Open in the latest Chrome with graphics acceleration enabled.|Crest heeft WebGL 2 nodig. Open de nieuwste versie van Chrome met grafische versnelling ingeschakeld.|O Crest precisa do WebGL 2. Abre o jogo na versão mais recente do Chrome com a aceleração gráfica ativada.
Crest couldn’t start. Reopen this page in the latest Chrome.|Crest kon niet starten. Open deze pagina opnieuw in de nieuwste versie van Chrome.|Não foi possível iniciar o Crest. Volta a abrir esta página na versão mais recente do Chrome.
Meet Crest, a tiny pet who loves candy, belly rubs and dancing.|Maak kennis met Crest, een klein vriendje dat dol is op snoepjes, buikknuffels en dansen.|Conhece o Crest, um bichinho que adora doces, festinhas na barriga e dançar.
`.trim().split('\n')){
  const [en,nl,pt]=line.split('|');strings[en]=[nl,pt];
}
export const guides=[
  ['pose-cheer','Together','Samen','Juntos','Open Together on two phones. Show a code on one, then scan or enter it on the other. Compare the four characters before accepting. Tap the live garden to enlarge it, drag it to move it or try Star Relay.','Open Samen op twee telefoons. Toon de code op de ene telefoon en scan of typ hem op de andere. Vergelijk de vier tekens voordat je accepteert. Tik op de tuin om hem te vergroten, versleep hem of speel Sterrenrace.','Abre Juntos nos dois telemóveis. Mostra o código num e lê-o ou introduz o código no outro. Compara os quatro caracteres antes de aceitares. Toca no jardim em direto para o ampliar, arrasta-o ou joga à Estafeta de estrelas.'],
  ['paw','Play together','Samen spelen','Brincar juntos','Tap the paw for activities. Tap the toy Crest brings to play.','Tik op het pootje voor het menu. Tik op het speelgoed dat Crest brengt om mee te spelen.','Toca na patinha para abrir o menu. Se o Crest te trouxer um brinquedo, toca nele para começar a jogar.'],
  ['sweet','Treats','Lekkernijen','Guloseimas','Tap the sky to drop a treat or choose one under Feed.','Tik in de lucht voor iets lekkers of kies een hapje bij Voeren.','Toca no céu para fazer cair um doce ou escolhe uma guloseima em «Dar comida».'],
  ['paw','Touch & cuddle','Aaien en knuffelen','Mimos e cócegas','Rub the belly slowly for a purr or quickly for giggles, even during games. Tickle a foot or tap it for a high five. Tap twice to jump. Drag up to lift, then wiggle your finger or gently shake your phone for a laugh.','Aai zachtjes over het buikje om Crest te laten spinnen of kietel het voor gegiechel, ook tijdens spelletjes. Tik op een voetje voor een high five. Tik twee keer om te springen. Til Crest op en wiebel met je vinger of schud zachtjes met je telefoon om hem te laten lachen.','Faz festinhas na barriga do Crest para o ouvires ronronar ou cócegas para o ouvires rir, mesmo durante os jogos. Toca num pezinho para dar mais cinco. Toca duas vezes para ele saltar. Pega-lhe ao colo e mexe o dedo de um lado para o outro ou abana o telemóvel de leve para o fazeres rir.'],
  ['heart','Squishy cheeks','Zachte wangetjes','Bochechas fofinhas','Put one finger on each cheek and slide them together. Let go for a giggle!','Leg op elk wangetje een vinger en schuif je vingers naar elkaar toe. Laat los en luister hoe Crest giechelt!','Põe um dedo em cada bochecha e aproxima os dedos. Larga e ouve o Crest rir!'],
  ['crest','Happy shivers','Blije kriebels','Arrepios de alegria','Gently rub a horn. Watch the shiver travel right to the tip!','Wrijf zachtjes over een hoorntje. Kijk hoe het tot in het puntje trilt!','Faz uma festinha num chifre. Olha como ele treme até à pontinha!'],
  ['dance','Make music','Samen muziek maken','Fazer música','Choose Dance or Sing, then tap or slide to play notes. In Sing, keep your finger down to hold a note. Pause to hear Crest answer. Use the arrows to change songs, tap the title to choose one or tap the square to stop.','Kies Dansen of Zingen. Tik of veeg om noten te spelen. Bij Zingen kun je je vinger op het scherm houden om een noot aan te houden. Wacht even tot Crest antwoordt. Wissel van liedje met de pijltjes, tik op de titel om te kiezen of op het vierkantje om te stoppen.','Escolhe «Dançar» ou «Cantar». Toca no ecrã ou desliza o dedo para tocares notas. Em «Cantar», mantém o dedo no ecrã para prolongares uma nota. Espera que o Crest responda. Usa as setas para mudares de música, toca no título para escolheres outra ou no quadrado para parares.'],
  ['ball','Catch & bubbles','Vangen en bellen','Bola e bolhas','Flick or tap to throw. Pop bubbles together or tap the sky to make more.','Veeg of tik om te gooien. Prik samen bellen of tik in de lucht voor meer.','Toca no ecrã ou desliza o dedo para lançar a bola. Rebenta bolhas com o Crest e toca no céu para fazer mais.'],
  ['firefly','Fireflies','Vuurvliegjes','Pirilampos','Guide a jump with your finger or tilt to run.','Leid een sprong met je vinger of kantel om te rennen.','Guia o salto com o dedo ou inclina o telemóvel para o Crest correr.'],
  ['drum','Echo','Echo','Eco','Watch the drums light up, then repeat the rhythm.','Kijk welke trommels oplichten en doe het ritme na.','Vê que tambores se iluminam e repete o ritmo.'],
  ['cup','Cups','Bekers','Copos','Follow the star, then tap the cup it’s hiding under.','Volg de ster en tik op de beker waaronder hij zit.','Segue a estrela e toca no copo que a esconde.'],
  ['trampoline','Bounce','Stuiter','Saltos','Slide the trampoline to catch Crest. Bounce off the sides to steer.','Vang Crest met de trampoline. Spring vanaf de rand om te sturen.','Move o trampolim para apanhar o Crest. Usa as pontas do trampolim para mudar a direção do salto.'],
  ['berry','Cravings','Trek','Petiscos','Remember the snack. Tap a plate or drag a treat to Crest.','Onthoud het hapje. Tik op een bord of sleep het hapje naar Crest.','Decora os petiscos que o Crest te pede. Toca num prato ou arrasta um petisco até ele.'],
  ['bath','Bubble Bath','Schuimbad','Banho de espuma','Tap a tool to pick it up. Tap it again to put it away. Rub the sponge on Crest, then use the comb to tap or swipe the foam into shape. Slide the shower over the suds and lift your finger to stop. Tap bubbles along the rim to pop them. Put the tool away to pop foam on Crest.','Tik op een hulpmiddel om het te pakken. Tik nog eens om het weg te leggen. Wrijf met de spons over Crest. Tik of veeg met de kam over het schuim voor een kapsel. Beweeg de douche over het schuim. Til je vinger op om te stoppen. Tik de bellen op de badrand stuk. Leg je hulpmiddel weg om ook de bellen op Crest te laten knappen.','Toca num utensílio para o usar e volta a tocar para o guardar. Esfrega o Crest com a esponja. Toca ou desliza com o pente sobre a espuma para lhe dar forma. Passa o chuveiro pela espuma e levanta o dedo para parar. Toca nas bolhas da borda da banheira para as rebentar. Guarda o utensílio para rebentares também as bolhas no Crest.'],
  ['cards','Pairs','Paren','Pares','Flip two cards at a time to find the matching pairs.','Draai telkens twee kaarten om en vind de paren.','Vira duas cartas de cada vez até encontrares todos os pares.'],
  ['paw','Peekaboo','Kiekeboe','Cu-cu!','Swipe across Crest’s eyes in the garden, or hold the top of the screen with a finger or two. Lift your hand for a surprise!','Veeg in de tuin over de oogjes van Crest of houd een of twee vingers bovenaan het scherm. Til je hand op voor een verrassing!','No jardim, desliza o dedo sobre os olhos do Crest ou mantém um ou dois dedos no topo do ecrã. Levanta a mão para uma surpresa!'],
  ['tricks','Tricks','Trucjes','Truques','Try Peekaboo, Sneeze and more.','Probeer Kiekeboe, Nies en meer.','Experimenta o «Cu-cu!», o «Espirrar» e os outros truques.'],
  ['pose-phone','Call a friend','Bel een vriendje','Ligar a um amigo','Pick Call in Tricks or wait for Crest to call. Pet Crest or tap the red phone to hang up.','Kies Bellen bij Trucjes of wacht tot Crest zelf belt. Aai Crest of tik op de rode telefoon om op te hangen.','Escolhe Ligar em Truques ou espera que o Crest ligue. Faz-lhe festinhas ou toca no telefone vermelho para desligar.'],
  ['nap','Sweet dreams','Slaap lekker','Bons sonhos','After lots of play, Crest may yawn and nap for a little while. Tap to wake Crest up. If you choose Nap, Crest sleeps until you wake your pet.','Na veel spelen gaat Crest soms gapen en even slapen. Tik om je maatje te wekken. Kies je zelf Slapen, dan slaapt Crest tot je hem wakker maakt.','Depois de brincar muito, o Crest pode bocejar e fazer uma sesta curta. Toca nele para o acordares. Se escolheres «Dormir», o Crest dorme até o acordares.'],
  ['dress','Dress up','Verkleden','Vestir','Pick colours, horns and paw pads. Tap the dice for a surprise, or save your pet’s icon from the profile.','Kies kleuren, hoorns en voetzooltjes. Tik op de dobbelsteen voor een verrassing of sla het icoon van je maatje op via het profiel.','Escolhe as cores, os chifres e as almofadinhas das patas. Toca no dado para teres uma surpresa ou guarda o ícone do Crest no perfil.'],
  ['star','Phone motion','Beweging','Movimento do telemóvel','Tilt to slide or roll the ball. Turn upside down for a back roll. Shake gently for stars and giggles.','Kantel om te glijden of de bal te rollen. Houd je telefoon ondersteboven en Crest rolt op zijn rug. Schud zachtjes voor sterretjes en gegiechel.','Inclina o telemóvel para o Crest deslizar ou para fazeres rolar a bola. Vira-o de pernas para o ar e o Crest deita-se de costas. Abana-o de leve para veres estrelinhas e ouvires o Crest rir.'],
  ['pose-wave','Selfie with Crest','Selfie met Crest','Selfie com o Crest','Open the camera and choose Selfie. Crest finds a spot next to you or between you. Drag to move, pinch to resize and tap a pose. You can still adjust Crest before saving.','Open de camera en kies Selfie. Crest zoekt een plekje naast je of tussen jullie in. Sleep om te verplaatsen, knijp om te verkleinen en tik op een pose. Je kunt Crest nog verplaatsen voor je de foto opslaat.','Abre a câmara e escolhe Selfie. O Crest encontra um lugar ao teu lado ou entre vocês. Arrasta-o para o mover, ajusta o tamanho com dois dedos e escolhe uma pose. Podes ajustá-lo antes de guardar.'],
  ['heart','Memories','Herinneringen','Recordações','Tap the name for friendship progress and stickers. The camera saves a photo.','Tik op de naam voor jullie vriendschap en stickers. Maak een foto met de camera.','Toca no nome para veres o nível de amizade e os autocolantes que já tens. Toca na máquina fotográfica para tirar uma fotografia.']
];
export function guideEntries(){
  const n=['en','nl','pt-PT'].indexOf(lang);
  return guides.map(row=>[row[0],row[1+n],row[4+n]]);
}
