/**
 * Yapay zekâ alanındaki büyük şirketlerin profilleri: haber sayfasının
 * yanındaki şirket kartı, /sirketler kataloğu ve şirket sayfaları buradan
 * beslenir.
 *
 * Yönetim, yatırımcı ve hedef bilgileri editörce derlenir; değiştiğinde bu
 * dosya güncellenir (COMPANY_PROFILES_CHECKED tarihi de). Halka açık
 * şirketlerin bilançoları ise elle yazılmaz: worker, ABD SEC'in herkese açık
 * XBRL verisinden (EDGAR) son 5 yıllık yıllık rakamları çeker ve veritabanına
 * yazar. `secCik` alanı o şirketin SEC kayıt numarasıdır.
 */

export type CompanyPerson = { name: string; role: string };
export type CompanyInvestor = { name: string; note?: string };

export type Company = {
  slug: string;
  name: string;
  /**
   * Haber metninde şirketi tanımak için adlar (büyük/küçük harfe duyarlı,
   * tam kelime). Ürün adları da olabilir: "ChatGPT" → OpenAI.
   */
  aliases: string[];
  status: "public" | "private" | "subsidiary";
  ticker?: string;
  exchange?: string;
  /** ABD SEC (EDGAR) kayıt numarası; bilanço verisi bununla çekilir. */
  secCik?: number;
  founded: number;
  headquarters: string;
  website: string;
  ceo: string;
  founders: string[];
  sector: string;
  /** Kartta görünen bir iki cümle. */
  summary: string;
  /** Şirket sayfasındaki biyografi paragrafları. */
  bio: string[];
  aiProducts: string[];
  goals: string[];
  leadership: CompanyPerson[];
  investors: CompanyInvestor[];
  /** Halka açık olmayan şirketlerin son finansman bilgisi. */
  funding?: string;
  /** Kartın ve sayfanın vurgu rengi. */
  color: string;
};

/** Profillerin en son elle kontrol edildiği gün. */
export const COMPANY_PROFILES_CHECKED = "2026-12-18";

const BIG_INDEX_FUNDS: CompanyInvestor[] = [
  { name: "Vanguard Group", note: "kurumsal yatırımcı" },
  { name: "BlackRock", note: "kurumsal yatırımcı" },
  { name: "State Street", note: "kurumsal yatırımcı" },
];

export const COMPANIES: Company[] = [
  {
    slug: "nvidia",
    name: "NVIDIA",
    aliases: ["NVIDIA", "Nvidia", "CUDA", "Jensen Huang"],
    status: "public",
    ticker: "NVDA",
    exchange: "NASDAQ",
    secCik: 1045810,
    founded: 1993,
    headquarters: "Santa Clara, Kaliforniya, ABD",
    website: "https://www.nvidia.com",
    ceo: "Jensen Huang",
    founders: ["Jensen Huang", "Chris Malachowsky", "Curtis Priem"],
    sector: "Yarı iletken · yapay zekâ çipleri",
    summary:
      "Yapay zekâ modellerinin eğitildiği grafik işlemcilerin (GPU) en büyük üreticisi; veri merkezi çipleriyle dünyanın en değerli şirketleri arasına girdi.",
    bio: [
      "NVIDIA 1993'te oyunlar için grafik kartı üreten bir şirket olarak kuruldu. 2006'da tanıttığı CUDA yazılım platformu, GPU'ların bilimsel hesaplama ve sonradan yapay zekâ için kullanılmasının önünü açtı.",
      "Bugün büyük dil modellerinin büyük bölümü NVIDIA'nın veri merkezi GPU'larıyla (Hopper, Blackwell ve sonraki nesiller) eğitiliyor. Şirket gelirinin çoğunu artık oyun değil veri merkezi işinden elde ediyor.",
    ],
    aiProducts: [
      "Blackwell ve Rubin veri merkezi GPU'ları",
      "CUDA yazılım platformu",
      "DGX sistemleri",
      "NVLink ağ teknolojisi",
    ],
    goals: [
      "Yapay zekâ veri merkezleri için çip, ağ ve yazılımı tek pakette sunmak",
      "Robotik ve otonom araçlarda ('fiziksel yapay zekâ') pazar oluşturmak",
      "Her yıl yeni bir GPU mimarisi çıkarmak",
    ],
    leadership: [
      { name: "Jensen Huang", role: "Kurucu ortak, CEO" },
      { name: "Colette Kress", role: "Finans direktörü (CFO)" },
    ],
    investors: [
      { name: "Jensen Huang", note: "kurucu, büyük bireysel hissedar" },
      ...BIG_INDEX_FUNDS,
    ],
    color: "#76b900",
  },
  {
    slug: "microsoft",
    name: "Microsoft",
    aliases: ["Microsoft", "Copilot", "Azure", "Satya Nadella", "GitHub"],
    status: "public",
    ticker: "MSFT",
    exchange: "NASDAQ",
    secCik: 789019,
    founded: 1975,
    headquarters: "Redmond, Washington, ABD",
    website: "https://www.microsoft.com",
    ceo: "Satya Nadella",
    founders: ["Bill Gates", "Paul Allen"],
    sector: "Yazılım · bulut · yapay zekâ",
    summary:
      "Windows, Office ve Azure bulutunun sahibi; OpenAI'ın en büyük yatırımcılarından biri ve Copilot asistanlarıyla yapay zekâyı ürünlerine yayıyor.",
    bio: [
      "Microsoft 1975'te Bill Gates ve Paul Allen tarafından kuruldu; Windows ve Office ile kişisel bilgisayar çağının en büyük yazılım şirketi oldu.",
      "Satya Nadella'nın 2014'te CEO olmasıyla şirket Azure bulutuna yöneldi. 2019'dan beri OpenAI'a milyarlarca dolar yatırdı; OpenAI modelleri Azure'da çalışıyor ve Microsoft'un Copilot ürünlerine güç veriyor.",
    ],
    aiProducts: [
      "Microsoft 365 Copilot",
      "GitHub Copilot",
      "Azure AI Foundry",
      "Maia yapay zekâ çipleri",
    ],
    goals: [
      "Copilot'u Windows, Office ve geliştirici araçlarının merkezine koymak",
      "Azure'u yapay zekâ modelleri için en büyük bulut yapmak",
      "Kendi modellerini (MAI) ve çiplerini geliştirmek",
    ],
    leadership: [
      { name: "Satya Nadella", role: "Yönetim kurulu başkanı ve CEO" },
      { name: "Amy Hood", role: "Finans direktörü (CFO)" },
      { name: "Brad Smith", role: "Başkan (President)" },
      { name: "Mustafa Suleyman", role: "Microsoft AI CEO'su" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#0078d4",
  },
  {
    slug: "alphabet",
    name: "Alphabet (Google)",
    aliases: ["Alphabet", "Google", "DeepMind", "Gemini", "Sundar Pichai", "YouTube", "Waymo"],
    status: "public",
    ticker: "GOOGL",
    exchange: "NASDAQ",
    secCik: 1652044,
    founded: 1998,
    headquarters: "Mountain View, Kaliforniya, ABD",
    website: "https://abc.xyz",
    ceo: "Sundar Pichai",
    founders: ["Larry Page", "Sergey Brin"],
    sector: "İnternet · bulut · yapay zekâ",
    summary:
      "Google, YouTube ve Waymo'nun çatı şirketi; Google DeepMind ile Gemini modellerini geliştiriyor ve kendi yapay zekâ çipi TPU'yu üretiyor.",
    bio: [
      "Google 1998'de Stanford öğrencileri Larry Page ve Sergey Brin tarafından kuruldu. 2015'te Alphabet adlı çatı şirket oluşturuldu.",
      "Bugünkü büyük dil modellerinin temelindeki Transformer mimarisi 2017'de Google araştırmacılarınca yayımlandı. 2023'te Google Brain ve DeepMind birleşerek Google DeepMind oldu; Gemini modelleri bu birimde geliştiriliyor.",
    ],
    aiProducts: [
      "Gemini modelleri ve uygulaması",
      "Google Cloud Vertex AI",
      "TPU yapay zekâ çipleri",
      "Waymo sürücüsüz taksi",
    ],
    goals: [
      "Gemini'yi Arama, Android ve Workspace'in merkezine koymak",
      "Genel yapay zekâya (AGI) güvenli biçimde ulaşmak (DeepMind)",
      "TPU çiplerini bulut müşterilerine açmak",
    ],
    leadership: [
      { name: "Sundar Pichai", role: "CEO" },
      { name: "Demis Hassabis", role: "Google DeepMind CEO'su" },
      { name: "Anat Ashkenazi", role: "Finans direktörü (CFO)" },
      { name: "Larry Page ve Sergey Brin", role: "Kurucular, yönetim kurulu üyeleri" },
    ],
    investors: [
      { name: "Larry Page ve Sergey Brin", note: "oy hakkı yüksek B sınıfı hisselerle kontrol" },
      ...BIG_INDEX_FUNDS,
    ],
    color: "#4285f4",
  },
  {
    slug: "meta",
    name: "Meta",
    aliases: ["Meta", "Llama", "Facebook", "Instagram", "WhatsApp", "Mark Zuckerberg"],
    status: "public",
    ticker: "META",
    exchange: "NASDAQ",
    secCik: 1326801,
    founded: 2004,
    headquarters: "Menlo Park, Kaliforniya, ABD",
    website: "https://about.meta.com",
    ceo: "Mark Zuckerberg",
    founders: [
      "Mark Zuckerberg",
      "Eduardo Saverin",
      "Andrew McCollum",
      "Dustin Moskovitz",
      "Chris Hughes",
    ],
    sector: "Sosyal medya · yapay zekâ",
    summary:
      "Facebook, Instagram ve WhatsApp'ın sahibi; açık ağırlıklı Llama modelleriyle tanındı ve Meta Superintelligence Labs ile 'süper zekâ' hedefine yatırım yapıyor.",
    bio: [
      "Facebook 2004'te Harvard'da kuruldu; 2021'de şirketin adı Meta oldu. Üç milyardan fazla insan her gün şirketin uygulamalarından birini kullanıyor.",
      "Meta 2023'ten itibaren Llama modellerini açık ağırlıklı olarak yayımladı. 2025'te Scale AI'a büyük yatırım yaparak kurucusu Alexandr Wang'ı Meta Superintelligence Labs'in başına getirdi.",
    ],
    aiProducts: [
      "Llama modelleri",
      "Meta AI asistanı",
      "Ray-Ban Meta akıllı gözlükleri",
      "MTIA çipleri",
    ],
    goals: [
      "Herkes için kişisel 'süper zekâ' geliştirmek",
      "Dev veri merkezleriyle hesaplama kapasitesini büyütmek",
      "Yapay zekâyı reklam ve içerik önerilerinde kullanmak",
    ],
    leadership: [
      { name: "Mark Zuckerberg", role: "Kurucu, yönetim kurulu başkanı ve CEO" },
      { name: "Susan Li", role: "Finans direktörü (CFO)" },
      { name: "Javier Olivan", role: "Operasyon direktörü (COO)" },
      { name: "Alexandr Wang", role: "Baş yapay zekâ sorumlusu (Meta Superintelligence Labs)" },
    ],
    investors: [
      { name: "Mark Zuckerberg", note: "B sınıfı hisselerle oy çoğunluğu" },
      ...BIG_INDEX_FUNDS,
    ],
    color: "#0866ff",
  },
  {
    slug: "amazon",
    name: "Amazon",
    aliases: ["Amazon", "AWS", "Alexa", "Andy Jassy"],
    status: "public",
    ticker: "AMZN",
    exchange: "NASDAQ",
    secCik: 1018724,
    founded: 1994,
    headquarters: "Seattle, Washington, ABD",
    website: "https://www.aboutamazon.com",
    ceo: "Andy Jassy",
    founders: ["Jeff Bezos"],
    sector: "E-ticaret · bulut · yapay zekâ",
    summary:
      "Dünyanın en büyük bulut sağlayıcısı AWS'nin sahibi; Anthropic'in en büyük yatırımcılarından biri ve kendi yapay zekâ çipleri Trainium'u geliştiriyor.",
    bio: [
      "Amazon 1994'te Jeff Bezos tarafından çevrim içi kitapçı olarak kuruldu, sonra her şeyi satan bir mağazaya dönüştü.",
      "2006'da başlayan Amazon Web Services (AWS) bugün dünyanın en büyük bulut hizmetidir. Amazon, Anthropic'e milyarlarca dolar yatırdı; Claude modelleri AWS Bedrock'ta sunuluyor ve Trainium çipleriyle eğitiliyor.",
    ],
    aiProducts: [
      "AWS Bedrock",
      "Trainium ve Inferentia çipleri",
      "Amazon Nova modelleri",
      "Alexa+",
    ],
    goals: [
      "AWS'yi yapay zekâ uygulamaları için varsayılan bulut yapmak",
      "Kendi çipleriyle yapay zekâ maliyetini düşürmek",
      "Alexa'yı üretken yapay zekâyla yenilemek",
    ],
    leadership: [
      { name: "Andy Jassy", role: "CEO" },
      { name: "Jeff Bezos", role: "Kurucu, yönetim kurulu icra başkanı" },
      { name: "Brian Olsavsky", role: "Finans direktörü (CFO)" },
      { name: "Matt Garman", role: "AWS CEO'su" },
    ],
    investors: [
      { name: "Jeff Bezos", note: "kurucu, büyük bireysel hissedar" },
      ...BIG_INDEX_FUNDS,
    ],
    color: "#ff9900",
  },
  {
    slug: "apple",
    name: "Apple",
    aliases: ["Apple", "iPhone", "Siri", "Apple Intelligence", "Tim Cook", "John Ternus"],
    status: "public",
    ticker: "AAPL",
    exchange: "NASDAQ",
    secCik: 320193,
    founded: 1976,
    headquarters: "Cupertino, Kaliforniya, ABD",
    website: "https://www.apple.com",
    ceo: "John Ternus",
    founders: ["Steve Jobs", "Steve Wozniak", "Ronald Wayne"],
    sector: "Tüketici elektroniği · yazılım",
    summary:
      "iPhone ve Mac'in üreticisi; cihaz üzerinde çalışan Apple Intelligence ile yapay zekâyı gizlilik odaklı biçimde ürünlerine ekliyor.",
    bio: [
      "Apple 1976'da Steve Jobs, Steve Wozniak ve Ronald Wayne tarafından kuruldu. iPhone (2007) şirketi dünyanın en değerli şirketlerinden biri yaptı.",
      "Apple 2024'te Apple Intelligence'ı tanıttı. Nisan 2026'da açıklanan plana göre Tim Cook 1 Eylül 2026'da yönetim kurulu icra başkanlığına geçti, donanım mühendisliği başkanı John Ternus CEO oldu.",
    ],
    aiProducts: [
      "Apple Intelligence",
      "Siri",
      "Apple silicon (M ve A serisi çipler)",
      "Private Cloud Compute",
    ],
    goals: [
      "Yapay zekâyı cihaz üzerinde ve gizliliği koruyarak çalıştırmak",
      "Siri'yi yeni nesil modellerle yenilemek",
    ],
    leadership: [
      { name: "John Ternus", role: "CEO (1 Eylül 2026'dan beri)" },
      { name: "Tim Cook", role: "Yönetim kurulu icra başkanı" },
      { name: "Kevan Parekh", role: "Finans direktörü (CFO)" },
      { name: "Craig Federighi", role: "Yazılım mühendisliği kıdemli başkan yardımcısı" },
    ],
    investors: [...BIG_INDEX_FUNDS, { name: "Berkshire Hathaway", note: "kurumsal yatırımcı" }],
    color: "#555555",
  },
  {
    slug: "tesla",
    name: "Tesla",
    aliases: ["Tesla", "Optimus", "Full Self-Driving"],
    status: "public",
    ticker: "TSLA",
    exchange: "NASDAQ",
    secCik: 1318605,
    founded: 2003,
    headquarters: "Austin, Teksas, ABD",
    website: "https://www.tesla.com",
    ceo: "Elon Musk",
    founders: ["Martin Eberhard", "Marc Tarpenning", "Elon Musk", "JB Straubel", "Ian Wright"],
    sector: "Elektrikli araç · otonom sürüş · robotik",
    summary:
      "Elektrikli araç üreticisi; otonom sürüş (FSD), robotaksi ve insansı robot Optimus ile kendini bir yapay zekâ ve robotik şirketi olarak konumluyor.",
    bio: [
      "Tesla 2003'te kuruldu; Elon Musk 2004'te ana yatırımcı olarak katıldı ve 2008'den beri CEO.",
      "Şirket, araç kameralarından toplanan veriyle eğittiği sinir ağlarını otonom sürüşte kullanıyor; insansı robot Optimus'u da aynı yaklaşımla geliştiriyor.",
    ],
    aiProducts: [
      "Full Self-Driving (FSD)",
      "Robotaksi hizmeti",
      "Optimus insansı robot",
      "Dojo / AI eğitim kümeleri",
    ],
    goals: [
      "Sürücüsüz robotaksi ağını yaygınlaştırmak",
      "Optimus robotlarını seri üretime geçirmek",
    ],
    leadership: [
      { name: "Elon Musk", role: "CEO" },
      { name: "Vaibhav Taneja", role: "Finans direktörü (CFO)" },
      { name: "Robyn Denholm", role: "Yönetim kurulu başkanı" },
    ],
    investors: [{ name: "Elon Musk", note: "en büyük bireysel hissedar" }, ...BIG_INDEX_FUNDS],
    color: "#cc0000",
  },
  {
    slug: "amd",
    name: "AMD",
    aliases: ["AMD", "Lisa Su"],
    status: "public",
    ticker: "AMD",
    exchange: "NASDAQ",
    secCik: 2488,
    founded: 1969,
    headquarters: "Santa Clara, Kaliforniya, ABD",
    website: "https://www.amd.com",
    ceo: "Lisa Su",
    founders: ["Jerry Sanders"],
    sector: "Yarı iletken · işlemci ve GPU",
    summary:
      "İşlemci ve grafik çipi üreticisi; Instinct serisi veri merkezi GPU'larıyla yapay zekâ çipi pazarında NVIDIA'nın en büyük rakibi.",
    bio: [
      "AMD 1969'da kuruldu. Lisa Su'nun 2014'te CEO olmasından sonra Ryzen ve EPYC işlemcilerle büyük bir geri dönüş yaptı.",
      "Şirket Instinct MI serisi GPU'lar ve açık kaynak ROCm yazılımıyla yapay zekâ veri merkezlerinde pay kazanmaya çalışıyor; OpenAI ve Meta gibi büyük müşterilerle anlaşmaları var.",
    ],
    aiProducts: [
      "Instinct MI serisi GPU'lar",
      "ROCm yazılım platformu",
      "EPYC sunucu işlemcileri",
      "Ryzen AI",
    ],
    goals: [
      "Yapay zekâ GPU pazarında NVIDIA'ya güçlü bir alternatif olmak",
      "Raf ölçeğinde tam yapay zekâ sistemleri sunmak",
    ],
    leadership: [
      { name: "Lisa Su", role: "Yönetim kurulu başkanı ve CEO" },
      { name: "Jean Hu", role: "Finans direktörü (CFO)" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#ed1c24",
  },
  {
    slug: "intel",
    name: "Intel",
    aliases: ["Intel", "Lip-Bu Tan"],
    status: "public",
    ticker: "INTC",
    exchange: "NASDAQ",
    secCik: 50863,
    founded: 1968,
    headquarters: "Santa Clara, Kaliforniya, ABD",
    website: "https://www.intel.com",
    ceo: "Lip-Bu Tan",
    founders: ["Gordon Moore", "Robert Noyce"],
    sector: "Yarı iletken · çip üretimi",
    summary:
      "Dünyanın en eski işlemci üreticilerinden; kendi fabrikalarında başkaları için de çip üreten (foundry) bir şirkete dönüşmeye çalışıyor.",
    bio: [
      "Intel 1968'de Gordon Moore ve Robert Noyce tarafından kuruldu ve x86 işlemcileriyle kişisel bilgisayar çağına yön verdi.",
      "Son yıllarda yapay zekâ çipi yarışında geride kalan Intel'in başına Mart 2025'te Lip-Bu Tan geçti. 2025'te ABD hükümeti şirkette yaklaşık yüzde 10 hisse aldı; NVIDIA ve SoftBank da yatırım yaptı.",
    ],
    aiProducts: [
      "Xeon sunucu işlemcileri",
      "Gaudi yapay zekâ hızlandırıcıları",
      "Core Ultra (yapay zekâ PC işlemcileri)",
      "Intel Foundry",
    ],
    goals: [
      "18A ve sonraki üretim teknolojileriyle çip üretiminde liderliği geri almak",
      "Dış müşterilere fabrika hizmeti satmak",
    ],
    leadership: [
      { name: "Lip-Bu Tan", role: "CEO" },
      { name: "David Zinsner", role: "Finans direktörü (CFO)" },
    ],
    investors: [
      { name: "ABD hükümeti", note: "2025'te yaklaşık %10 hisse" },
      { name: "NVIDIA", note: "2025'te 5 milyar $ yatırım" },
      { name: "SoftBank", note: "2025'te 2 milyar $ yatırım" },
      ...BIG_INDEX_FUNDS,
    ],
    color: "#0068b5",
  },
  {
    slug: "broadcom",
    name: "Broadcom",
    aliases: ["Broadcom", "Hock Tan", "VMware"],
    status: "public",
    ticker: "AVGO",
    exchange: "NASDAQ",
    secCik: 1730168,
    founded: 1961,
    headquarters: "Palo Alto, Kaliforniya, ABD",
    website: "https://www.broadcom.com",
    ceo: "Hock Tan",
    founders: ["Henry Samueli", "Henry Nicholas"],
    sector: "Yarı iletken · altyapı yazılımı",
    summary:
      "Ağ çipleri ve şirketlere özel yapay zekâ çipleri (ASIC) tasarlıyor; Google'ın TPU'su ve OpenAI'ın kendi çipi gibi projelerin ortağı.",
    bio: [
      "Bugünkü Broadcom, kökeni 1961'deki HP yarı iletken birimine dayanan Avago'nun 2016'da Broadcom Corporation'ı satın almasıyla oluştu.",
      "Şirket büyük bulut şirketleri için özel yapay zekâ hızlandırıcıları ve veri merkezi ağ çipleri üretiyor; 2023'te VMware'i satın aldı.",
    ],
    aiProducts: [
      "Özel yapay zekâ çipleri (XPU / ASIC)",
      "Tomahawk ve Jericho ağ çipleri",
      "VMware Cloud Foundation",
    ],
    goals: [
      "Büyük yapay zekâ şirketlerinin özel çip ortağı olmak",
      "Yapay zekâ kümeleri için Ethernet ağlarında lider olmak",
    ],
    leadership: [
      { name: "Hock Tan", role: "Başkan ve CEO" },
      { name: "Kirsten Spears", role: "Finans direktörü (CFO)" },
      { name: "Henry Samueli", role: "Yönetim kurulu başkanı" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#cc092f",
  },
  {
    slug: "tsmc",
    name: "TSMC",
    aliases: ["TSMC", "Taiwan Semiconductor"],
    status: "public",
    ticker: "TSM",
    exchange: "NYSE (ADR) · Tayvan Borsası",
    secCik: 1046179,
    founded: 1987,
    headquarters: "Hsinchu, Tayvan",
    website: "https://www.tsmc.com",
    ceo: "C. C. Wei",
    founders: ["Morris Chang"],
    sector: "Yarı iletken · sözleşmeli çip üretimi",
    summary:
      "Dünyanın en büyük sözleşmeli çip üreticisi; NVIDIA, Apple ve AMD'nin en gelişmiş çipleri onun fabrikalarında üretiliyor.",
    bio: [
      "TSMC 1987'de Morris Chang tarafından kuruldu ve yalnızca başkalarının tasarladığı çipleri üreten 'foundry' modelini başlattı.",
      "Bugün en ileri üretim teknolojilerinde (3 nm, 2 nm) pazarın büyük bölümü TSMC'de. Yapay zekâ GPU'larının paketlenmesinde kullanılan CoWoS teknolojisi de şirketin en kritik ürünlerinden.",
    ],
    aiProducts: ["3 nm ve 2 nm üretim süreçleri", "CoWoS gelişmiş paketleme"],
    goals: [
      "Yapay zekâ çipleri için üretim ve paketleme kapasitesini artırmak",
      "ABD, Japonya ve Almanya'da fabrikalar kurmak",
    ],
    leadership: [
      { name: "C. C. Wei", role: "Yönetim kurulu başkanı ve CEO" },
      { name: "Wendell Huang", role: "Finans direktörü (CFO)" },
    ],
    investors: [
      { name: "Tayvan Ulusal Kalkınma Fonu", note: "en büyük tek hissedar" },
      { name: "Uluslararası kurumsal yatırımcılar", note: "hisselerin çoğunluğu" },
    ],
    color: "#c4161c",
  },
  {
    slug: "asml",
    name: "ASML",
    aliases: ["ASML"],
    status: "public",
    ticker: "ASML",
    exchange: "NASDAQ · Euronext Amsterdam",
    secCik: 937966,
    founded: 1984,
    headquarters: "Veldhoven, Hollanda",
    website: "https://www.asml.com",
    ceo: "Christophe Fouquet",
    founders: ["ASM International ve Philips ortak girişimi"],
    sector: "Yarı iletken ekipmanı",
    summary:
      "En gelişmiş çiplerin üretildiği EUV litografi makinelerinin dünyadaki tek üreticisi; Mistral AI'ın en büyük hissedarı.",
    bio: [
      "ASML 1984'te Philips ve ASM International'ın ortak girişimi olarak kuruldu.",
      "Şirketin aşırı morötesi (EUV) litografi makineleri olmadan bugünün en ileri yapay zekâ çipleri üretilemiyor. ASML 2025'te Mistral AI'ın finansman turuna liderlik ederek en büyük hissedarı oldu.",
    ],
    aiProducts: ["EUV ve High-NA EUV litografi makineleri"],
    goals: [
      "High-NA EUV makinelerini seri üretime almak",
      "Avrupa'nın yapay zekâ ekosistemini desteklemek",
    ],
    leadership: [
      { name: "Christophe Fouquet", role: "Başkan ve CEO" },
      { name: "Roger Dassen", role: "Finans direktörü (CFO)" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#10069f",
  },
  {
    slug: "ibm",
    name: "IBM",
    aliases: ["IBM", "watsonx", "Arvind Krishna"],
    status: "public",
    ticker: "IBM",
    exchange: "NYSE",
    secCik: 51143,
    founded: 1911,
    headquarters: "Armonk, New York, ABD",
    website: "https://www.ibm.com",
    ceo: "Arvind Krishna",
    founders: ["Charles Ranlett Flint"],
    sector: "Kurumsal yazılım · danışmanlık · kuantum",
    summary:
      "Kurumsal yazılım ve danışmanlık devi; watsonx platformu ve Granite modelleriyle şirketlere yapay zekâ, ayrıca kuantum bilgisayarlar geliştiriyor.",
    bio: [
      "IBM 1911'de kuruldu ve bilgisayar tarihinin en köklü şirketlerinden biri. Watson sistemi 2011'de Jeopardy! yarışmasını kazanmasıyla tanınmıştı.",
      "Bugün şirket hibrit bulut (Red Hat), kurumsal yapay zekâ (watsonx, Granite) ve kuantum hesaplamaya odaklanıyor.",
    ],
    aiProducts: [
      "watsonx platformu",
      "Granite açık modelleri",
      "Red Hat OpenShift AI",
      "IBM Quantum",
    ],
    goals: [
      "Şirketlerin yapay zekâyı güvenle kullanmasını sağlamak",
      "Hata düzeltmeli kuantum bilgisayar üretmek",
    ],
    leadership: [
      { name: "Arvind Krishna", role: "Yönetim kurulu başkanı ve CEO" },
      { name: "Jim Kavanaugh", role: "Finans direktörü (CFO)" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#0f62fe",
  },
  {
    slug: "oracle",
    name: "Oracle",
    aliases: ["Oracle", "Larry Ellison"],
    status: "public",
    ticker: "ORCL",
    exchange: "NYSE",
    secCik: 1341439,
    founded: 1977,
    headquarters: "Austin, Teksas, ABD",
    website: "https://www.oracle.com",
    ceo: "Clay Magouyrk ve Mike Sicilia (ortak CEO)",
    founders: ["Larry Ellison", "Bob Miner", "Ed Oates"],
    sector: "Veritabanı · bulut altyapısı",
    summary:
      "Veritabanı yazılımının öncüsü; OpenAI'ın Stargate projesi dahil dev yapay zekâ veri merkezleri kurarak bulut işini hızla büyütüyor.",
    bio: [
      "Oracle 1977'de Larry Ellison ve ortakları tarafından kuruldu ve kurumsal veritabanı pazarının lideri oldu.",
      "Şirket son yıllarda Oracle Cloud Infrastructure ile yapay zekâ şirketlerine hesaplama kapasitesi kiralıyor; OpenAI ile yüz milyarlarca dolarlık veri merkezi anlaşmaları yaptı. Eylül 2025'te Clay Magouyrk ve Mike Sicilia ortak CEO oldu.",
    ],
    aiProducts: [
      "Oracle Cloud Infrastructure (OCI)",
      "Oracle Database 23ai",
      "Stargate veri merkezleri",
    ],
    goals: ["Yapay zekâ eğitimi için en büyük bulut sağlayıcılardan biri olmak"],
    leadership: [
      { name: "Clay Magouyrk", role: "Ortak CEO" },
      { name: "Mike Sicilia", role: "Ortak CEO" },
      {
        name: "Larry Ellison",
        role: "Kurucu, yönetim kurulu başkanı ve teknoloji direktörü (CTO)",
      },
      { name: "Safra Catz", role: "Yönetim kurulu başkan yardımcısı" },
    ],
    investors: [{ name: "Larry Ellison", note: "en büyük hissedar" }, ...BIG_INDEX_FUNDS],
    color: "#c74634",
  },
  {
    slug: "salesforce",
    name: "Salesforce",
    aliases: ["Salesforce", "Agentforce", "Marc Benioff", "Slack"],
    status: "public",
    ticker: "CRM",
    exchange: "NYSE",
    secCik: 1108524,
    founded: 1999,
    headquarters: "San Francisco, Kaliforniya, ABD",
    website: "https://www.salesforce.com",
    ceo: "Marc Benioff",
    founders: ["Marc Benioff", "Parker Harris", "Dave Moellenhoff", "Frank Domingues"],
    sector: "Kurumsal yazılım (CRM)",
    summary:
      "Müşteri ilişkileri yazılımının (CRM) lideri; Agentforce ile şirketlere iş yapan yapay zekâ ajanları sunuyor.",
    bio: [
      "Salesforce 1999'da internetten kiralanan yazılım (SaaS) modeliyle kuruldu. Slack ve Tableau gibi şirketleri satın aldı.",
      "Şirket 2024'ten beri stratejisini Agentforce adlı yapay zekâ ajanları platformu üzerine kurdu.",
    ],
    aiProducts: ["Agentforce", "Einstein", "Slack AI", "Data Cloud"],
    goals: ["Şirketlere 'dijital iş gücü' olarak yapay zekâ ajanları satmak"],
    leadership: [
      { name: "Marc Benioff", role: "Kurucu, yönetim kurulu başkanı ve CEO" },
      { name: "Robin Washington", role: "Finans ve operasyon direktörü" },
    ],
    investors: BIG_INDEX_FUNDS,
    color: "#00a1e0",
  },
  {
    slug: "palantir",
    name: "Palantir",
    aliases: ["Palantir", "Alex Karp"],
    status: "public",
    ticker: "PLTR",
    exchange: "NASDAQ",
    secCik: 1321655,
    founded: 2003,
    headquarters: "Denver, Colorado, ABD",
    website: "https://www.palantir.com",
    ceo: "Alex Karp",
    founders: ["Peter Thiel", "Alex Karp", "Joe Lonsdale", "Stephen Cohen", "Nathan Gettings"],
    sector: "Veri analitiği · savunma yazılımı",
    summary:
      "Devletlere ve şirketlere veri analitiği yazılımı sağlıyor; AIP platformuyla büyük dil modellerini kurumsal verilere bağlıyor.",
    bio: [
      "Palantir 2003'te Peter Thiel, Alex Karp ve ortakları tarafından kuruldu; ilk müşterileri ABD istihbarat ve savunma kurumlarıydı.",
      "2023'te tanıttığı AIP (Artificial Intelligence Platform) ile ticari müşterilerde hızlı büyüdü ve 2024'te S&P 500 endeksine girdi.",
    ],
    aiProducts: ["AIP", "Foundry", "Gotham", "Maven Smart System"],
    goals: ["Kurumların yapay zekâyı gerçek operasyonlarda kullanmasını sağlamak"],
    leadership: [
      { name: "Alex Karp", role: "Kurucu ortak ve CEO" },
      { name: "Peter Thiel", role: "Kurucu ortak, yönetim kurulu başkanı" },
      { name: "Shyam Sankar", role: "Teknoloji direktörü (CTO)" },
      { name: "David Glazer", role: "Finans direktörü (CFO)" },
    ],
    investors: [{ name: "Kurucular", note: "F sınıfı hisselerle oy kontrolü" }, ...BIG_INDEX_FUNDS],
    color: "#101113",
  },
  {
    slug: "baidu",
    name: "Baidu",
    aliases: ["Baidu", "ERNIE", "Ernie Bot", "Robin Li"],
    status: "public",
    ticker: "BIDU",
    exchange: "NASDAQ · Hong Kong Borsası",
    secCik: 1329099,
    founded: 2000,
    headquarters: "Pekin, Çin",
    website: "https://ir.baidu.com",
    ceo: "Robin Li",
    founders: ["Robin Li", "Eric Xu"],
    sector: "İnternet arama · yapay zekâ",
    summary:
      "Çin'in en büyük arama motoru; ERNIE modelleri, Kunlun çipleri ve Apollo Go sürücüsüz taksi hizmetiyle Çin'in yapay zekâ öncülerinden.",
    bio: [
      "Baidu 2000'de Robin Li ve Eric Xu tarafından kuruldu ve Çin'in en büyük arama motoru oldu.",
      "Şirket ERNIE büyük dil modellerini ve Apollo Go sürücüsüz taksi hizmetini geliştiriyor; finansal tablolarını Çin yuanıyla (CNY) raporluyor.",
    ],
    aiProducts: [
      "ERNIE modelleri",
      "Apollo Go robotaksi",
      "Kunlun yapay zekâ çipleri",
      "Baidu AI Cloud",
    ],
    goals: [
      "Arama ve bulut işini yapay zekâ etrafında yeniden kurmak",
      "Robotaksi hizmetini Çin dışına taşımak",
    ],
    leadership: [{ name: "Robin Li", role: "Kurucu ortak, yönetim kurulu başkanı ve CEO" }],
    investors: [{ name: "Robin Li", note: "kurucu, oy çoğunluğu" }],
    color: "#2932e1",
  },
  {
    slug: "openai",
    name: "OpenAI",
    aliases: ["OpenAI", "ChatGPT", "Sam Altman", "Sora", "Codex"],
    status: "private",
    founded: 2015,
    headquarters: "San Francisco, Kaliforniya, ABD",
    website: "https://openai.com",
    ceo: "Sam Altman",
    founders: [
      "Sam Altman",
      "Greg Brockman",
      "Ilya Sutskever",
      "Elon Musk",
      "Wojciech Zaremba",
      "John Schulman",
      "ve diğerleri",
    ],
    sector: "Yapay zekâ araştırma ve ürünleri",
    summary:
      "ChatGPT'nin ve GPT modellerinin geliştiricisi; Ekim 2025'te kâr amaçlı kamu yararı şirketine (PBC) dönüştü, halka açık değil.",
    bio: [
      "OpenAI 2015'te kâr amacı gütmeyen bir araştırma laboratuvarı olarak kuruldu. 2022 sonunda yayımladığı ChatGPT, üretken yapay zekâ dalgasını başlattı.",
      "Ekim 2025'teki yeniden yapılanmayla iş kolu OpenAI Group PBC oldu; kâr amacı gütmeyen OpenAI Foundation ve Microsoft en büyük hissedarlar arasında.",
    ],
    aiProducts: ["ChatGPT", "GPT modelleri", "Codex", "Sora", "OpenAI API"],
    goals: [
      "İnsanlığın tamamına fayda sağlayan genel yapay zekâ (AGI) geliştirmek",
      "Stargate ile dev hesaplama altyapısı kurmak",
    ],
    leadership: [
      { name: "Sam Altman", role: "CEO" },
      { name: "Greg Brockman", role: "Kurucu ortak, başkan (President)" },
      { name: "Sarah Friar", role: "Finans direktörü (CFO)" },
      { name: "Bret Taylor", role: "Yönetim kurulu başkanı" },
      { name: "Jakub Pachocki", role: "Baş bilim insanı" },
    ],
    investors: [
      { name: "OpenAI Foundation", note: "kâr amacı gütmeyen ana kuruluş" },
      { name: "Microsoft", note: "2019'dan beri en büyük stratejik yatırımcı" },
      { name: "SoftBank" },
      { name: "Thrive Capital" },
      { name: "NVIDIA" },
    ],
    funding: "2026 başında 122 milyar $'lık turla 852 milyar $ değerleme (halka açık değil).",
    color: "#10a37f",
  },
  {
    slug: "anthropic",
    name: "Anthropic",
    aliases: ["Anthropic", "Claude", "Dario Amodei"],
    status: "public",
    ticker: "ANT",
    exchange: "NASDAQ",
    secCik: 2130357,
    founded: 2021,
    headquarters: "San Francisco, Kaliforniya, ABD",
    website: "https://www.anthropic.com",
    ceo: "Dario Amodei",
    founders: [
      "Dario Amodei",
      "Daniela Amodei",
      "Jared Kaplan",
      "Jack Clark",
      "Tom Brown",
      "Chris Olah",
      "Sam McCandlish",
      "Ben Mann",
    ],
    sector: "Yapay zekâ araştırma ve ürünleri",
    summary:
      "Claude modellerinin geliştiricisi; yapay zekâ güvenliğini merkeze alan bir kamu yararı şirketi (PBC). Kasım 2026'dan beri NASDAQ'ta ANT koduyla işlem görüyor.",
    bio: [
      "Anthropic 2021'de, çoğu daha önce OpenAI'da çalışan bir grup araştırmacı tarafından kuruldu. Kendini yapay zekâ güvenliği ve araştırma şirketi olarak tanımlıyor.",
      "Şirketin Claude modelleri özellikle yazılım geliştirme ve kurumsal kullanımda yaygın. Amazon ve Google en büyük stratejik yatırımcıları arasında.",
      "Anthropic Kasım 2026'da NASDAQ'ta halka açıldı. 81 milyar doları aşan halka arz, o güne kadarki en büyük halka arz oldu.",
    ],
    aiProducts: ["Claude modelleri", "Claude uygulaması", "Claude Code", "Anthropic API"],
    goals: [
      "Güvenilir, yorumlanabilir ve yönlendirilebilir yapay zekâ sistemleri geliştirmek",
      "Güvenlik araştırmasında sektöre örnek olmak",
    ],
    leadership: [
      { name: "Dario Amodei", role: "Kurucu ortak ve CEO" },
      { name: "Daniela Amodei", role: "Kurucu ortak, başkan (President)" },
      { name: "Jared Kaplan", role: "Kurucu ortak, baş bilim sorumlusu" },
      { name: "Krishna Rao", role: "Finans direktörü (CFO)" },
    ],
    investors: [
      { name: "Amazon", note: "stratejik yatırımcı" },
      { name: "Google", note: "stratejik yatırımcı" },
      { name: "Microsoft ve NVIDIA", note: "2025 sonunda stratejik ortaklık" },
      { name: "GIC, ICONIQ, Fidelity, Lightspeed", note: "finansal yatırımcılar" },
    ],
    funding:
      "Kasım 2026'da NASDAQ'ta halka arz (ANT): 81 milyar $'ın üzerinde. Öncesinde Mayıs 2026 Seri H: 65 milyar $, 965 milyar $ değerleme.",
    color: "#d97757",
  },
  {
    slug: "xai",
    name: "xAI",
    aliases: ["xAI", "Grok", "Colossus"],
    status: "subsidiary",
    founded: 2023,
    headquarters: "Palo Alto, Kaliforniya, ABD",
    website: "https://x.ai",
    ceo: "Elon Musk",
    founders: ["Elon Musk", "Igor Babuschkin", "ve diğer araştırmacılar"],
    sector: "Yapay zekâ araştırma ve ürünleri",
    summary:
      "Grok modellerinin geliştiricisi; Şubat 2026'da SpaceX ile birleşti. SpaceX Haziran 2026'da halka açıldı.",
    bio: [
      "xAI 2023'te Elon Musk tarafından kuruldu. Mart 2025'te sosyal ağ X ile birleşti ve Memphis'teki Colossus süper bilgisayarını kurdu.",
      "Şubat 2026'da SpaceX, xAI'ı bünyesine kattı; birleşik şirket Haziran 2026'da NASDAQ'ta halka açıldı. Bu nedenle xAI'ın ayrı bilançosu yayımlanmıyor.",
    ],
    aiProducts: [
      "Grok modelleri",
      "Grok uygulaması ve X entegrasyonu",
      "Colossus süper bilgisayarı",
    ],
    goals: [
      "'Evreni anlamak' için yapay zekâ geliştirmek",
      "Uzayda veri merkezleri kurmak (SpaceX ile)",
    ],
    leadership: [{ name: "Elon Musk", role: "Kurucu, SpaceX ve xAI CEO'su" }],
    investors: [
      { name: "SpaceX", note: "ana şirket" },
      { name: "Elon Musk", note: "SpaceX'in kontrol hissedarı" },
    ],
    funding:
      "SpaceX bünyesinde; SpaceX hisseleri Haziran 2026'dan beri NASDAQ'ta SPCX koduyla işlem görüyor.",
    color: "#111111",
  },
  {
    slug: "mistral-ai",
    name: "Mistral AI",
    aliases: ["Mistral AI", "Mistral", "Le Chat", "Arthur Mensch"],
    status: "private",
    founded: 2023,
    headquarters: "Paris, Fransa",
    website: "https://mistral.ai",
    ceo: "Arthur Mensch",
    founders: ["Arthur Mensch", "Guillaume Lample", "Timothée Lacroix"],
    sector: "Yapay zekâ modelleri",
    summary:
      "Avrupa'nın önde gelen yapay zekâ şirketi; açık ağırlıklı ve ticari modeller geliştiriyor, en büyük hissedarı ASML.",
    bio: [
      "Mistral AI 2023'te Google DeepMind ve Meta'dan ayrılan üç Fransız araştırmacı tarafından Paris'te kuruldu.",
      "Şirket açık ağırlıklı modelleri ve Le Chat asistanıyla tanındı. Eylül 2025'te ASML liderliğindeki 1,7 milyar €'luk turla yaklaşık 11,7 milyar € değerlemeye ulaştı.",
    ],
    aiProducts: ["Mistral Large ve açık modeller", "Le Chat", "Codestral", "Mistral Compute"],
    goals: ["Avrupa'ya bağımsız bir yapay zekâ altyapısı kazandırmak"],
    leadership: [
      { name: "Arthur Mensch", role: "Kurucu ortak ve CEO" },
      { name: "Guillaume Lample", role: "Kurucu ortak, baş bilim insanı" },
      { name: "Timothée Lacroix", role: "Kurucu ortak, teknoloji direktörü (CTO)" },
    ],
    investors: [
      { name: "ASML", note: "en büyük hissedar (2025)" },
      { name: "Lightspeed Venture Partners" },
      { name: "Andreessen Horowitz" },
      { name: "General Catalyst" },
      { name: "NVIDIA" },
    ],
    funding: "Eylül 2025 Seri C: 1,7 milyar €, ~11,7 milyar € değerleme.",
    color: "#fa520f",
  },
  {
    slug: "cohere",
    name: "Cohere",
    aliases: ["Cohere", "Aidan Gomez"],
    status: "private",
    founded: 2019,
    headquarters: "Toronto, Kanada",
    website: "https://cohere.com",
    ceo: "Aidan Gomez",
    founders: ["Aidan Gomez", "Nick Frosst", "Ivan Zhang"],
    sector: "Kurumsal yapay zekâ",
    summary:
      "Şirketlere özel, güvenli çalışan dil modelleri geliştiren Kanadalı yapay zekâ şirketi; kurucusu Transformer makalesinin yazarlarından.",
    bio: [
      "Cohere 2019'da Toronto'da kuruldu. Kurucu Aidan Gomez, Transformer mimarisini tanıtan 2017 tarihli 'Attention Is All You Need' makalesinin ortak yazarlarındandır.",
      "Şirket tüketici sohbet botu yerine kurumların kendi altyapısında çalışabilen modellere odaklanıyor.",
    ],
    aiProducts: ["Command modelleri", "Embed ve Rerank", "North ajan platformu"],
    goals: ["Bankalar, devletler ve büyük şirketler için güvenli yapay zekâ sunmak"],
    leadership: [
      { name: "Aidan Gomez", role: "Kurucu ortak ve CEO" },
      { name: "Nick Frosst", role: "Kurucu ortak" },
      { name: "Ivan Zhang", role: "Kurucu ortak" },
    ],
    investors: [
      { name: "Radical Ventures" },
      { name: "Inovia Capital" },
      { name: "NVIDIA" },
      { name: "Oracle" },
      { name: "Salesforce Ventures" },
    ],
    color: "#39594d",
  },
  {
    slug: "perplexity",
    name: "Perplexity",
    aliases: ["Perplexity", "Aravind Srinivas"],
    status: "private",
    founded: 2022,
    headquarters: "San Francisco, Kaliforniya, ABD",
    website: "https://www.perplexity.ai",
    ceo: "Aravind Srinivas",
    founders: ["Aravind Srinivas", "Denis Yarats", "Johnny Ho", "Andy Konwinski"],
    sector: "Yapay zekâ destekli arama",
    summary:
      "Kaynak göstererek yanıt veren yapay zekâ arama motoru; Comet adlı yapay zekâ tarayıcısını da geliştiriyor.",
    bio: [
      "Perplexity 2022'de kuruldu; soruları web'deki kaynaklara dayanarak ve atıf vererek yanıtlayan bir 'cevap motoru' sunuyor.",
      "Şirket Google'ın arama pazarına meydan okuyan en tanınmış girişimlerden biri.",
    ],
    aiProducts: ["Perplexity arama", "Comet tarayıcısı", "Sonar API"],
    goals: ["Aramayı bağlantı listesinden doğrudan yanıta dönüştürmek"],
    leadership: [
      { name: "Aravind Srinivas", role: "Kurucu ortak ve CEO" },
      { name: "Denis Yarats", role: "Kurucu ortak, teknoloji direktörü (CTO)" },
    ],
    investors: [
      { name: "Jeff Bezos" },
      { name: "NVIDIA" },
      { name: "IVP" },
      { name: "NEA" },
      { name: "SoftBank Vision Fund 2" },
    ],
    color: "#20808d",
  },
  {
    slug: "databricks",
    name: "Databricks",
    aliases: ["Databricks", "Ali Ghodsi", "Mosaic AI"],
    status: "private",
    founded: 2013,
    headquarters: "San Francisco, Kaliforniya, ABD",
    website: "https://www.databricks.com",
    ceo: "Ali Ghodsi",
    founders: [
      "Ali Ghodsi",
      "Matei Zaharia",
      "Ion Stoica",
      "Reynold Xin",
      "Patrick Wendell",
      "Andy Konwinski",
      "Arsalan Tavakoli-Shiraji",
    ],
    sector: "Veri ve yapay zekâ platformu",
    summary:
      "Şirketlerin verilerini tek yerde toplayıp yapay zekâ uygulamaları kurmasını sağlayan veri platformu; Apache Spark'ın yaratıcıları kurdu.",
    bio: [
      "Databricks 2013'te UC Berkeley'de Apache Spark'ı geliştiren araştırmacılar tarafından kuruldu.",
      "Şirket 'lakehouse' veri platformu ve Mosaic AI araçlarıyla kurumların kendi verileriyle yapay zekâ ajanları kurmasına odaklanıyor.",
    ],
    aiProducts: ["Databricks Data Intelligence Platform", "Mosaic AI", "Agent Bricks"],
    goals: ["Kurumsal verinin ve yapay zekânın merkezi platformu olmak"],
    leadership: [
      { name: "Ali Ghodsi", role: "Kurucu ortak ve CEO" },
      { name: "Matei Zaharia", role: "Kurucu ortak, teknoloji direktörü (CTO)" },
    ],
    investors: [
      { name: "Andreessen Horowitz" },
      { name: "Thrive Capital" },
      { name: "Insight Partners" },
      { name: "NVIDIA" },
    ],
    color: "#ff3621",
  },
  {
    slug: "hugging-face",
    name: "Hugging Face",
    aliases: ["Hugging Face", "HuggingFace", "Clément Delangue"],
    status: "private",
    founded: 2016,
    headquarters: "New York, ABD · Paris, Fransa",
    website: "https://huggingface.co",
    ceo: "Clément Delangue",
    founders: ["Clément Delangue", "Julien Chaumond", "Thomas Wolf"],
    sector: "Açık kaynak yapay zekâ platformu",
    summary:
      "Açık yapay zekâ modellerinin ve veri setlerinin paylaşıldığı en büyük platform; 'yapay zekânın GitHub'ı' olarak anılıyor.",
    bio: [
      "Hugging Face 2016'da sohbet uygulaması olarak kuruldu, sonra Transformers kütüphanesiyle açık kaynak yapay zekânın merkezi oldu.",
      "Platformda milyonlarca model, veri seti ve demo uygulaması barınıyor.",
    ],
    aiProducts: ["Hugging Face Hub", "Transformers kütüphanesi", "Spaces", "LeRobot"],
    goals: ["Yapay zekâyı açık ve herkesin erişebileceği hale getirmek"],
    leadership: [
      { name: "Clément Delangue", role: "Kurucu ortak ve CEO" },
      { name: "Julien Chaumond", role: "Kurucu ortak, teknoloji direktörü (CTO)" },
      { name: "Thomas Wolf", role: "Kurucu ortak, baş bilim sorumlusu" },
    ],
    investors: [
      { name: "Salesforce Ventures" },
      { name: "Google" },
      { name: "Amazon" },
      { name: "NVIDIA" },
      { name: "Sound Ventures" },
    ],
    funding: "Ağustos 2023 Seri D: 235 milyon $, 4,5 milyar $ değerleme.",
    color: "#ff9d00",
  },
  {
    slug: "deepseek",
    name: "DeepSeek",
    aliases: ["DeepSeek", "Liang Wenfeng"],
    status: "private",
    founded: 2023,
    headquarters: "Hangzhou, Çin",
    website: "https://www.deepseek.com",
    ceo: "Liang Wenfeng",
    founders: ["Liang Wenfeng"],
    sector: "Yapay zekâ modelleri",
    summary:
      "Düşük maliyetle eğittiği açık ağırlıklı R1 ve V3 modelleriyle 2025 başında piyasaları sarsan Çinli yapay zekâ laboratuvarı.",
    bio: [
      "DeepSeek 2023'te Çinli fon yönetim şirketi High-Flyer'ın kurucusu Liang Wenfeng tarafından kuruldu.",
      "Ocak 2025'te yayımladığı DeepSeek-R1 akıl yürütme modeli, rakiplerine göre çok daha düşük maliyetle benzer başarı göstermesiyle dünya çapında ses getirdi.",
    ],
    aiProducts: ["DeepSeek-V3 ve R1 açık modelleri", "DeepSeek uygulaması ve API"],
    goals: ["Genel yapay zekâya (AGI) açık araştırmayla ulaşmak"],
    leadership: [{ name: "Liang Wenfeng", role: "Kurucu ve CEO" }],
    investors: [{ name: "High-Flyer", note: "kurucunun fon şirketi, tek finansman kaynağı" }],
    color: "#4d6bfe",
  },
];

/**
 * TradingView sembolü ("NASDAQ:NVDA"): borsa alanının ilk kelimesi + kod.
 * Halka açık olmayan ya da kodu olmayan şirkette null.
 */
export function tradingViewSymbol(company: Company): string | null {
  if (company.status !== "public" || !company.ticker || !company.exchange) return null;
  const exchange = company.exchange.split(/[\s·(]/)[0]!.toUpperCase();
  return `${exchange}:${company.ticker}`;
}

const bySlug = new Map(COMPANIES.map((c) => [c.slug, c]));

export function getCompany(slug: string): Company | undefined {
  return bySlug.get(slug);
}

export const COMPANY_STATUS_LABELS: Record<Company["status"], string> = {
  public: "Halka açık",
  private: "Halka açık değil",
  subsidiary: "Başka şirketin parçası",
};

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Takma adlar tam kelime olarak aranır: "Intel" eşleşir, "Intelligence" eşleşmez. */
const matchers = COMPANIES.map((company) => ({
  company,
  pattern: new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${company.aliases.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}])`,
    "gu",
  ),
}));

/**
 * Haberde geçen şirketleri en çok anılandan aza sıralar. Başlıktaki anma
 * metindekinden ağır basar. Yalnız en az bir kez anılan şirketler döner.
 */
export function findCompaniesInText(input: { title: string; body?: string }, limit = 3): Company[] {
  const scored: { company: Company; score: number }[] = [];
  for (const { company, pattern } of matchers) {
    const inTitle = input.title.match(pattern)?.length ?? 0;
    const inBody = input.body?.match(pattern)?.length ?? 0;
    const score = inTitle * 3 + inBody;
    if (score > 0) scored.push({ company, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.company);
}

/**
 * Aramada Türkçe harf farkları sorun olmasın: "NVIDIA", "nvıdıa", "Nvİdİa"
 * hepsi "nvidia" olur. ı/İ/I → i, ç → c, ğ → g, ö → o, ş → s, ü → u, şapkalı
 * harfler şapkasız olur; diğer aksanlar da atılır.
 */
export function foldSearchText(input: string): string {
  return input
    .replace(/[ıIİ]/g, "i")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type CompanySuggestion = {
  slug: string;
  name: string;
  ticker?: string;
  /** Aramada eşleşecek adlar, foldSearchText'ten geçmiş halde. */
  keys: string[];
};

/** Arama kutusunun önerileri için hafif liste (biyografiler tarayıcıya gitmesin). */
export const COMPANY_SUGGESTIONS: CompanySuggestion[] = COMPANIES.map((company) => ({
  slug: company.slug,
  name: company.name,
  ticker: company.ticker,
  keys: [...new Set([company.name, ...company.aliases, company.ticker ?? ""])]
    .filter(Boolean)
    .map(foldSearchText),
}));

/**
 * Yazılan metinle başlayan şirketler: "n" → NVIDIA, "op" → OpenAI. Adın ya da
 * takma adın herhangi bir kelimesinin başı da sayılır ("micro" → Microsoft,
 * "nadella" → Microsoft); tek harfte yalnız baştan eşleşme sayılır ki "n"
 * yazınca adı N ile başlayanlar gelsin. Baştan eşleşenler önce, sonra alfabetik.
 */
export function suggestCompanies(
  query: string,
  list: CompanySuggestion[] = COMPANY_SUGGESTIONS,
  limit = 8,
): CompanySuggestion[] {
  const q = foldSearchText(query);
  if (!q) return [];
  const scored: { item: CompanySuggestion; score: number }[] = [];
  for (const item of list) {
    let score = 0;
    for (const key of item.keys) {
      if (key.startsWith(q)) score = Math.max(score, 2);
      else if (q.length >= 2 && key.split(/[\s\-().]+/).some((word) => word.startsWith(q))) {
        score = Math.max(score, 1);
      }
    }
    if (score > 0) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, "tr"))
    .slice(0, limit)
    .map((s) => s.item);
}
