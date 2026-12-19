/**
 * Yapay zekâ sözlüğü: /sozluk sayfası ve haber metinlerindeki terim
 * açıklamaları (üstüne gelince çıkan kısa not) bu listeden beslenir.
 *
 * Her terimin Türkçe ve İngilizce adı, kısa (ipucu) ve uzun (sayfa)
 * açıklaması vardır. `match` haber metninde aranacak biçimlerdir:
 * - Boşluksuz ve en az iki büyük harfli olanlar (LLM, GPU, MoE) büyük/küçük
 *   harfe duyarlı aranır.
 * - Diğerleri harf duyarsız aranır; Türkçe İ/ı doğru eşleşir.
 * - Sonu "*" ile biten biçim ekleri de kapsar ("halüsinasyon*" →
 *   "halüsinasyonlar"). "*" olmayan biçim yalnız tam kelimeyle (ya da
 *   kesme işaretli ekle: "GPU'lar") eşleşir.
 */
export type GlossaryEntry = {
  slug: string;
  term: { tr: string; en: string };
  short: { tr: string; en: string };
  long: { tr: string; en: string };
  match: { tr: string[]; en: string[] };
};

export const GLOSSARY: GlossaryEntry[] = [
  {
    slug: "llm",
    term: { tr: "LLM (büyük dil modeli)", en: "LLM (large language model)" },
    short: {
      tr: "Çok büyük miktarda metinle eğitilmiş, yazı okuyup yazabilen yapay zekâ modeli.",
      en: "An AI model trained on huge amounts of text that can read and write language.",
    },
    long: {
      tr: "ChatGPT, Claude ve Gemini gibi sohbet botlarının arkasındaki model türü. İnternetten, kitaplardan ve kodlardan oluşan devasa metinlerle eğitilir; bir cümlede sıradaki kelimeyi tahmin etmeyi öğrenerek soru yanıtlama, özetleme, çeviri ve kod yazma gibi işleri yapar.",
      en: "The kind of model behind chatbots such as ChatGPT, Claude and Gemini. It is trained on vast amounts of text from the web, books and code, and by learning to predict the next word it can answer questions, summarize, translate and write code.",
    },
    match: {
      tr: ["LLM", "büyük dil model*"],
      en: ["LLM", "LLMs", "large language model*"],
    },
  },
  {
    slug: "token",
    term: { tr: "Token", en: "Token" },
    short: {
      tr: "Modelin metni böldüğü küçük parça; genelde bir kelime ya da kelimenin bir kısmı.",
      en: "A small chunk of text a model works with, usually a word or part of a word.",
    },
    long: {
      tr: "Dil modelleri metni harf harf değil token denen parçalar hâlinde okur. Kabaca 1 token, İngilizcede 4 harfe denk gelir; Türkçede kelimeler daha çok parçaya bölünür. Yapay zekâ şirketleri kullanım ücretini ve modelin bir seferde okuyabileceği metin miktarını token sayısıyla ölçer.",
      en: "Language models read text not letter by letter but in pieces called tokens. Roughly one token is about four characters of English. AI companies price their services and measure how much text a model can handle at once in tokens.",
    },
    match: { tr: ["token*"], en: ["token*"] },
  },
  {
    slug: "gpu",
    term: { tr: "GPU (grafik işlemci)", en: "GPU (graphics processing unit)" },
    short: {
      tr: "Aynı anda binlerce hesap yapabilen çip; yapay zekâ eğitiminin ana donanımı.",
      en: "A chip that runs thousands of calculations at once, the main hardware for AI.",
    },
    long: {
      tr: "Önce oyunlarda görüntü çizmek için geliştirildi. Binlerce küçük hesabı aynı anda yapabildiği için yapay zekâ modellerini eğitmek ve çalıştırmak için en uygun donanım oldu. Bu pazarın büyük kısmı Nvidia'nın elinde; AMD ve Intel de rakip çipler üretiyor.",
      en: "First built to draw graphics for games. Because it can do thousands of small calculations in parallel, it became the best hardware for training and running AI models. Nvidia holds most of this market, with AMD and Intel making rival chips.",
    },
    match: { tr: ["GPU"], en: ["GPU", "GPUs"] },
  },
  {
    slug: "tpu",
    term: { tr: "TPU", en: "TPU (tensor processing unit)" },
    short: {
      tr: "Google'ın yalnızca yapay zekâ hesapları için tasarladığı özel çip.",
      en: "A chip Google designed specifically for AI workloads.",
    },
    long: {
      tr: "Tensor Processing Unit. Google'ın kendi veri merkezlerinde kullandığı, yapay zekâ modellerini eğitmek ve çalıştırmak için tasarlanmış çip. Gemini gibi modeller büyük ölçüde TPU'larla eğitilir; Google Cloud müşterileri de kiralayabilir.",
      en: "Tensor Processing Unit. A chip Google designed to train and run AI models in its own data centers. Models such as Gemini are largely trained on TPUs, and Google Cloud customers can rent them.",
    },
    match: { tr: ["TPU"], en: ["TPU", "TPUs"] },
  },
  {
    slug: "parametre",
    term: { tr: "Parametre", en: "Parameter" },
    short: {
      tr: "Modelin eğitimde öğrendiği sayısal ayar; sayısı modelin büyüklüğünü gösterir.",
      en: "A number a model learns during training; the count shows how big the model is.",
    },
    long: {
      tr: 'Bir yapay zekâ modeli milyarlarca sayıdan oluşur; eğitim bu sayıları doğru değerlere ayarlamaktır. "70 milyar parametreli model" gibi ifadeler modelin büyüklüğünü anlatır. Genelde daha çok parametre daha yetenekli ama daha pahalı çalışan model demektir.',
      en: 'An AI model is made of billions of numbers, and training means tuning them to the right values. Phrases like "a 70-billion-parameter model" describe its size. More parameters usually means a more capable but more expensive model.',
    },
    match: { tr: ["parametre*"], en: ["parameter*"] },
  },
  {
    slug: "transformer",
    term: { tr: "Transformer", en: "Transformer" },
    short: {
      tr: "Bugünkü dil modellerinin neredeyse hepsinin dayandığı yapay sinir ağı mimarisi.",
      en: "The neural network design behind almost all of today's language models.",
    },
    long: {
      tr: 'Google araştırmacılarının 2017\'de yayımladığı "Attention Is All You Need" makalesiyle tanıtıldı. Bir cümledeki tüm kelimelerin birbirleriyle ilişkisine aynı anda bakabilmesi, büyük modelleri hızlı eğitmeyi mümkün kıldı. GPT\'deki "T" harfi Transformer\'dan gelir.',
      en: 'Introduced by Google researchers in the 2017 paper "Attention Is All You Need". Because it looks at how every word in a sentence relates to every other at once, it made training large models fast. The "T" in GPT stands for Transformer.',
    },
    match: { tr: ["transformer*"], en: ["transformer*"] },
  },
  {
    slug: "egitim",
    term: { tr: "Eğitim (training)", en: "Training" },
    short: {
      tr: "Modelin çok sayıda örnekten öğrenerek oluşturulduğu, en pahalı aşama.",
      en: "The costly stage where a model is built by learning from huge numbers of examples.",
    },
    long: {
      tr: "Büyük bir modeli eğitmek binlerce GPU'nun haftalarca, hatta aylarca çalışması demektir ve yüz milyonlarca dolara mal olabilir. Şirketlerin veri merkezi yatırımlarının büyük kısmı bu işe gider. Eğitim bittikten sonra model kullanıma sunulur; bu kullanıma çıkarım denir.",
      en: "Training a large model can keep thousands of GPUs busy for weeks or months and cost hundreds of millions of dollars. Much of the industry's data center spending goes to it. Once training ends, the model is put to use, which is called inference.",
    },
    match: { tr: ["model eğitim*"], en: ["model training", "training run*"] },
  },
  {
    slug: "cikarim",
    term: { tr: "Çıkarım (inference)", en: "Inference" },
    short: {
      tr: "Eğitilmiş modelin kullanıcıya yanıt üretmesi; her soruda yapılan hesap.",
      en: "A trained model producing answers; the computing done for every request.",
    },
    long: {
      tr: "Bir sohbet botuna soru sorduğunuzda modelin yanıtı üretmesi çıkarımdır. Eğitim bir kez yapılır, çıkarım ise her kullanımda tekrarlanır; bu yüzden kullanıcı sayısı arttıkça çıkarım maliyeti şirketler için en büyük gider kalemlerinden biri olur.",
      en: "When you ask a chatbot something, the model generating the answer is inference. Training happens once, but inference happens on every use, so as users grow it becomes one of the biggest costs for AI companies.",
    },
    match: { tr: ["çıkarım*", "inference"], en: ["inference"] },
  },
  {
    slug: "ince-ayar",
    term: { tr: "İnce ayar (fine-tuning)", en: "Fine-tuning" },
    short: {
      tr: "Hazır bir modeli belirli bir iş için az miktarda ek veriyle yeniden eğitmek.",
      en: "Further training a ready model on a smaller dataset for a specific job.",
    },
    long: {
      tr: "Sıfırdan model eğitmek çok pahalı olduğu için şirketler genel bir modeli alıp kendi verileriyle biraz daha eğitir. Örneğin bir hukuk firması modeli dava metinleriyle ince ayar yaparak kendi işine daha uygun hâle getirebilir.",
      en: "Training a model from scratch is very expensive, so companies take a general model and train it a bit more on their own data. A law firm, for example, can fine-tune a model on case files to suit its work.",
    },
    match: { tr: ["ince ayar*", "fine-tuning"], en: ["fine-tun*"] },
  },
  {
    slug: "halusinasyon",
    term: { tr: "Halüsinasyon", en: "Hallucination" },
    short: {
      tr: "Modelin gerçek olmayan bir bilgiyi kendinden emin biçimde uydurması.",
      en: "When a model confidently makes up information that isn't true.",
    },
    long: {
      tr: "Dil modelleri doğruyu bilmekten çok akıcı metin üretmek üzere eğitildiği için bazen var olmayan bir kaynağı, rakamı ya da olayı gerçekmiş gibi yazabilir. Bu yüzden yapay zekâ yanıtlarını önemli konularda bir kaynaktan doğrulamak gerekir.",
      en: "Because language models are trained to produce fluent text rather than to know the truth, they sometimes write a non-existent source, figure or event as if it were real. Important answers should be checked against a source.",
    },
    match: { tr: ["halüsinasyon*"], en: ["hallucinat*"] },
  },
  {
    slug: "baglam-penceresi",
    term: { tr: "Bağlam penceresi", en: "Context window" },
    short: {
      tr: "Modelin tek seferde aklında tutabildiği en fazla metin miktarı (token cinsinden).",
      en: "The most text, in tokens, a model can take into account at once.",
    },
    long: {
      tr: "Sohbetin geçmişi, yüklenen belgeler ve sorunuz bu pencereye sığmak zorundadır. Pencere büyüdükçe model daha uzun kitapları, kod tabanlarını ya da raporları tek seferde okuyabilir. Bugün bazı modellerin penceresi bir milyon tokenı aşıyor.",
      en: "The chat history, uploaded documents and your question all have to fit in this window. A bigger window lets a model read longer books, codebases or reports in one go. Some models today handle more than a million tokens.",
    },
    match: { tr: ["bağlam pencere*", "context window"], en: ["context window*"] },
  },
  {
    slug: "prompt",
    term: { tr: "Prompt (istem)", en: "Prompt" },
    short: {
      tr: "Yapay zekâya yazdığınız soru ya da talimat.",
      en: "The question or instruction you give an AI model.",
    },
    long: {
      tr: 'Modelden ne istediğinizi anlatan metin. Ne kadar açık ve ayrıntılı yazılırsa yanıt genelde o kadar iyi olur. İyi istem yazma becerisine "prompt mühendisliği" de denir.',
      en: 'The text that tells a model what you want. The clearer and more detailed it is, the better the answer usually is. The skill of writing good prompts is called "prompt engineering".',
    },
    match: { tr: ["prompt*"], en: ["prompt*"] },
  },
  {
    slug: "agi",
    term: { tr: "AGI (yapay genel zekâ)", en: "AGI (artificial general intelligence)" },
    short: {
      tr: "İnsanın yapabildiği hemen her zihinsel işi yapabilecek varsayımsal yapay zekâ.",
      en: "Hypothetical AI that could do almost any mental task a human can.",
    },
    long: {
      tr: "Bugünkü yapay zekâ belirli işlerde çok iyi ama her alanda insan düzeyinde değil. AGI, bu düzeye ulaşmış bir sistemi anlatır. OpenAI, Google DeepMind ve Anthropic gibi şirketler hedeflerini AGI olarak tanımlıyor; ne zaman ve nasıl gerçekleşeceği tartışmalı.",
      en: "Today's AI is excellent at certain tasks but not human-level everywhere. AGI describes a system that would be. Companies such as OpenAI, Google DeepMind and Anthropic name it as their goal; when or whether it will arrive is debated.",
    },
    match: {
      tr: ["AGI", "yapay genel zek*"],
      en: ["AGI", "artificial general intelligence"],
    },
  },
  {
    slug: "acik-agirlik",
    term: { tr: "Açık ağırlıklı model", en: "Open-weight model" },
    short: {
      tr: "Ayarları (ağırlıkları) herkesin indirip kendi bilgisayarında çalıştırabildiği model.",
      en: "A model whose weights anyone can download and run on their own hardware.",
    },
    long: {
      tr: "Meta'nın Llama'sı, Mistral ve DeepSeek modelleri gibi. Kapalı modellere (ör. GPT, Claude) yalnızca şirketin sunucusu üzerinden erişilirken açık ağırlıklı modeller indirilip değiştirilebilir. Haberlerde sık sık \"açık kaynak\" diye de geçer.",
      en: "Examples include Meta's Llama, Mistral and DeepSeek. Closed models such as GPT or Claude are only reachable through the company's servers, while open-weight models can be downloaded and modified. News often calls them \"open source\".",
    },
    match: { tr: ["açık ağırlık*", "open-weight"], en: ["open-weight*", "open weight*"] },
  },
  {
    slug: "cok-modlu",
    term: { tr: "Çok modlu (multimodal)", en: "Multimodal" },
    short: {
      tr: "Yalnız metni değil görüntü, ses ve videoyu da anlayıp üretebilen model.",
      en: "A model that handles not just text but also images, audio and video.",
    },
    long: {
      tr: "Çok modlu bir modele bir fotoğraf gösterip ne olduğunu sorabilir, sesli konuşabilir ya da bir grafiği yorumlatabilirsiniz. GPT-4o ve Gemini gibi yeni nesil modellerin çoğu çok modludur.",
      en: "You can show a multimodal model a photo and ask about it, talk to it by voice or have it read a chart. Most new models, such as GPT-4o and Gemini, are multimodal.",
    },
    match: { tr: ["çok modlu", "multimodal"], en: ["multimodal*"] },
  },
  {
    slug: "ajan",
    term: { tr: "Yapay zekâ ajanı (agent)", en: "AI agent" },
    short: {
      tr: "Yalnız yanıt vermeyip araç kullanarak kendi başına adım adım iş yapan yapay zekâ.",
      en: "AI that doesn't just answer but takes steps on its own using tools.",
    },
    long: {
      tr: "Bir ajan web'de arama yapabilir, dosya açabilir, kod çalıştırabilir ya da form doldurabilir. \"Bana uçak bileti bul ve karşılaştır\" gibi çok adımlı bir işi parçalara bölüp sırayla yapar. Şirketler 2025'ten beri bu alana büyük yatırım yapıyor.",
      en: 'An agent can search the web, open files, run code or fill in forms. It breaks a multi-step job like "find and compare flights for me" into parts and works through them. Companies have been investing heavily here since 2025.',
    },
    match: {
      tr: ["yapay zekâ ajan*", "yapay zeka ajan*", "AI ajan*", "ajanlar*", "ajanı", "ajanları"],
      en: ["AI agent*", "agentic"],
    },
  },
  {
    slug: "akil-yurutme",
    term: { tr: "Akıl yürütme modeli", en: "Reasoning model" },
    short: {
      tr: 'Yanıt vermeden önce adım adım "düşünen", zor sorularda daha başarılı model.',
      en: "A model that works through a problem step by step before answering.",
    },
    long: {
      tr: "OpenAI'nin o1 modeliyle 2024'te yaygınlaştı. Model yanıtı hemen yazmak yerine önce kendi içinde ara adımlar üretir; matematik, kod ve bilim sorularında belirgin şekilde daha iyi sonuç verir ama daha yavaş ve pahalı çalışır.",
      en: "Popularised by OpenAI's o1 in 2024. Instead of answering at once, the model first writes out intermediate steps for itself. It does much better on maths, code and science, but is slower and more expensive.",
    },
    match: { tr: ["akıl yürütme*"], en: ["reasoning model*"] },
  },
  {
    slug: "rag",
    term: { tr: "RAG", en: "RAG (retrieval-augmented generation)" },
    short: {
      tr: "Modelin yanıt vermeden önce bir belge arşivinden ilgili bilgiyi bulup kullanması.",
      en: "A model looking up relevant documents first, then answering from them.",
    },
    long: {
      tr: "Retrieval-Augmented Generation. Modelin eğitimde görmediği güncel ya da şirkete özel bilgilerle yanıt vermesini sağlar: önce sorulan konuyla ilgili belgeler aranır, sonra model bunları okuyarak yanıt yazar. Halüsinasyonu da azaltır.",
      en: "Retrieval-Augmented Generation. It lets a model answer with up-to-date or company-specific information it never saw in training: relevant documents are found first, then the model reads them to answer. It also reduces hallucinations.",
    },
    match: { tr: ["RAG"], en: ["RAG", "retrieval-augmented"] },
  },
  {
    slug: "api",
    term: { tr: "API", en: "API" },
    short: {
      tr: "Programların bir hizmete (ör. bir yapay zekâ modeline) bağlanmak için kullandığı kapı.",
      en: "The doorway programs use to connect to a service, such as an AI model.",
    },
    long: {
      tr: "Application Programming Interface. Geliştiriciler bir yapay zekâ modelini kendi uygulamalarına API üzerinden bağlar ve kullandıkları token kadar ücret öder. OpenAI, Anthropic ve Google gelirlerinin önemli bir kısmını API satışından elde eder.",
      en: "Application Programming Interface. Developers plug an AI model into their apps through an API and pay for the tokens they use. OpenAI, Anthropic and Google earn a large share of their revenue from API sales.",
    },
    match: { tr: ["API"], en: ["API", "APIs"] },
  },
  {
    slug: "benchmark",
    term: { tr: "Benchmark (kıyaslama testi)", en: "Benchmark" },
    short: {
      tr: "Modellerin yeteneklerini karşılaştırmak için kullanılan standart test.",
      en: "A standard test used to compare what models can do.",
    },
    long: {
      tr: "Matematik soruları, kod yazma görevleri ya da genel kültür sınavları gibi sabit soru setleridir. Şirketler yeni bir model duyururken bu testlerdeki puanlarını paylaşır. Ancak puanlar her zaman gerçek kullanımdaki başarıyı tam yansıtmaz.",
      en: "Fixed sets of questions such as maths problems, coding tasks or general knowledge exams. Companies share these scores when they announce a new model, though scores don't always reflect real-world usefulness.",
    },
    match: { tr: ["benchmark*", "kıyaslama test*"], en: ["benchmark*"] },
  },
  {
    slug: "veri-merkezi",
    term: { tr: "Veri merkezi", en: "Data center" },
    short: {
      tr: "Binlerce sunucu ve çipin bir arada çalıştığı, çok elektrik tüketen tesis.",
      en: "A facility packed with thousands of servers and chips that uses lots of power.",
    },
    long: {
      tr: "Yapay zekâ modelleri bu tesislerde eğitilir ve çalıştırılır. Microsoft, Google, Amazon ve Meta her yıl veri merkezlerine on milyarlarca dolar harcıyor. Elektrik ve soğutma ihtiyacı yüzünden enerji şirketleri de bu yarışın bir parçası oldu.",
      en: "AI models are trained and run in these facilities. Microsoft, Google, Amazon and Meta spend tens of billions of dollars a year on them. Their need for power and cooling has pulled energy companies into the race too.",
    },
    match: { tr: ["veri merkez*"], en: ["data center*", "data centre*"] },
  },
  {
    slug: "yari-iletken",
    term: { tr: "Yarı iletken", en: "Semiconductor" },
    short: {
      tr: 'Çiplerin yapıldığı malzeme; sektörde "çip" ile aynı anlamda kullanılır.',
      en: "The material chips are made from; often used to mean chips in general.",
    },
    long: {
      tr: 'Haberlerde "yarı iletken şirketleri" denince Nvidia, AMD, Intel, TSMC ve ASML gibi çip tasarlayan, üreten ya da üretim makinesi yapan şirketler kastedilir. Yapay zekâ talebi bu şirketlerin gelirini ve hisse fiyatını doğrudan etkiler.',
      en: '"Semiconductor companies" in the news means firms that design or make chips, or the machines that make them, such as Nvidia, AMD, Intel, TSMC and ASML. AI demand directly drives their revenue and share prices.',
    },
    match: { tr: ["yarı iletken*", "yarıiletken*"], en: ["semiconductor*"] },
  },
  {
    slug: "hbm",
    term: { tr: "HBM (yüksek bant genişlikli bellek)", en: "HBM (high-bandwidth memory)" },
    short: {
      tr: "Yapay zekâ çiplerinin yanına yerleştirilen, çok hızlı veri aktaran özel bellek.",
      en: "Very fast memory stacked next to AI chips.",
    },
    long: {
      tr: "Büyük modeller hesap yaparken sürekli veri okur; bellek yavaşsa çip boşta bekler. HBM bu darboğazı aşmak için üst üste dizilmiş bellek katmanlarından oluşur. SK Hynix, Samsung ve Micron başlıca üreticilerdir.",
      en: "Large models constantly read data while computing; if memory is slow the chip sits idle. HBM stacks memory layers to remove this bottleneck. SK Hynix, Samsung and Micron are the main makers.",
    },
    match: { tr: ["HBM"], en: ["HBM"] },
  },
  {
    slug: "damitma",
    term: { tr: "Damıtma (distillation)", en: "Distillation" },
    short: {
      tr: "Büyük bir modelin bilgisini daha küçük ve ucuz bir modele aktarmak.",
      en: "Teaching a smaller, cheaper model to copy a bigger one.",
    },
    long: {
      tr: "Küçük model, büyük modelin verdiği yanıtları örnek alarak eğitilir. Böylece telefonda bile çalışabilen, neredeyse aynı kalitede ama çok daha ucuz modeller elde edilir. Bir şirketin başka bir şirketin modelini izinsiz damıtması zaman zaman tartışma konusu olur.",
      en: "The small model is trained on the big model's answers, giving a much cheaper model of nearly the same quality, sometimes small enough to run on a phone. One company distilling another's model without permission is a recurring controversy.",
    },
    match: { tr: ["damıtma*", "distilasyon*"], en: ["distillation", "distilled", "distill"] },
  },
  {
    slug: "moe",
    term: { tr: "MoE (uzmanlar karışımı)", en: "MoE (mixture of experts)" },
    short: {
      tr: "Her soruda modelin yalnız ilgili bölümlerinin çalıştığı, daha verimli mimari.",
      en: "A design where only the relevant parts of a model run for each request.",
    },
    long: {
      tr: 'Model birçok "uzman" alt ağdan oluşur ve her kelime için yalnız birkaçı devreye girer. Böylece model çok büyük olsa da her yanıt daha az hesapla üretilir. DeepSeek ve Mixtral gibi modeller bu yöntemi kullanır.',
      en: 'The model is made of many "expert" sub-networks and only a few activate for each word. A very large model can then answer with far less computing. Models such as DeepSeek and Mixtral use it.',
    },
    match: {
      tr: ["MoE", "uzman karışım*", "uzmanlar karışım*"],
      en: ["MoE", "mixture of experts", "mixture-of-experts"],
    },
  },
  {
    slug: "kuantizasyon",
    term: { tr: "Kuantizasyon (niceleme)", en: "Quantization" },
    short: {
      tr: "Modeldeki sayıları daha az hassasiyetle saklayarak onu küçültmek ve hızlandırmak.",
      en: "Storing a model's numbers with less precision to make it smaller and faster.",
    },
    long: {
      tr: "Parametreler normalde uzun ondalıklı sayılarla tutulur. Kuantizasyon bunları kısaltır; model az miktarda kalite kaybıyla yarı ya da çeyrek boyuta iner ve sıradan bilgisayarlarda çalışabilir hâle gelir.",
      en: "Parameters are normally stored as long decimal numbers. Quantization shortens them, shrinking the model to a half or a quarter of its size with little quality loss so it can run on ordinary computers.",
    },
    match: { tr: ["kuantizasyon*", "niceleme*"], en: ["quantiz*"] },
  },
  {
    slug: "embedding",
    term: { tr: "Embedding (vektör temsili)", en: "Embedding" },
    short: {
      tr: "Bir metnin anlamını sayı listesi olarak ifade etmek; benzer anlamlar yakın sayılar alır.",
      en: "Turning the meaning of text into a list of numbers so similar ideas sit close.",
    },
    long: {
      tr: 'Bilgisayar kelimeleri anlamaz ama sayıları karşılaştırabilir. Embedding, "kedi" ile "kedicik" gibi anlamca yakın ifadeleri yakın sayılarla temsil eder. Arama motorları, öneri sistemleri ve RAG bu yöntemle çalışır.',
      en: 'Computers don\'t understand words but can compare numbers. Embeddings give similar meanings, like "cat" and "kitten", similar numbers. Search engines, recommendation systems and RAG rely on them.',
    },
    match: { tr: ["embedding*"], en: ["embedding*"] },
  },
  {
    slug: "difuzyon",
    term: { tr: "Difüzyon modeli", en: "Diffusion model" },
    short: {
      tr: "Rastgele gürültüden adım adım görüntü ya da video oluşturan model türü.",
      en: "A model that builds images or video step by step out of random noise.",
    },
    long: {
      tr: "Midjourney, Stable Diffusion ve Sora gibi görsel/video araçlarının temelidir. Model, bulanık bir gürültüyü verilen açıklamaya uyacak şekilde adım adım temizleyerek resim ortaya çıkarmayı öğrenir.",
      en: "The basis of image and video tools such as Midjourney, Stable Diffusion and Sora. The model learns to clean up random noise step by step until a picture matching the description appears.",
    },
    match: { tr: ["difüzyon*"], en: ["diffusion model*"] },
  },
  {
    slug: "sinir-agi",
    term: { tr: "Yapay sinir ağı", en: "Neural network" },
    short: {
      tr: "Beyindeki sinir hücrelerinden esinlenen, katmanlardan oluşan hesaplama yapısı.",
      en: "A layered computing system loosely inspired by brain cells.",
    },
    long: {
      tr: 'Birbirine bağlı yapay "nöron" katmanlarından oluşur; her bağlantının gücü bir parametredir. Örnekler gösterildikçe bu bağlantılar ayarlanır ve ağ öğrenir. Dil modelleri dahil bugünkü yapay zekânın neredeyse tamamı sinir ağıdır.',
      en: 'It is made of layers of connected artificial "neurons", and the strength of each connection is a parameter. As it sees examples those connections are adjusted and the network learns. Almost all of today\'s AI, language models included, is neural networks.',
    },
    match: { tr: ["sinir ağ*"], en: ["neural network*", "neural net"] },
  },
  {
    slug: "derin-ogrenme",
    term: { tr: "Derin öğrenme", en: "Deep learning" },
    short: {
      tr: "Çok katmanlı (derin) sinir ağlarıyla yapılan makine öğrenmesi.",
      en: "Machine learning with neural networks that have many layers.",
    },
    long: {
      tr: "2012'den itibaren görüntü tanıma, ses tanıma ve çeviride büyük sıçramalar sağladı. Bugünkü yapay zekâ patlamasının temeli bu yöntemdir. 2018 Turing Ödülü bu alandaki çalışmaları için Hinton, LeCun ve Bengio'ya verildi.",
      en: "From 2012 on it drove huge leaps in image recognition, speech recognition and translation, and it underpins today's AI boom. Hinton, LeCun and Bengio won the 2018 Turing Award for this work.",
    },
    match: { tr: ["derin öğrenme*"], en: ["deep learning"] },
  },
  {
    slug: "makine-ogrenmesi",
    term: { tr: "Makine öğrenmesi", en: "Machine learning" },
    short: {
      tr: "Bilgisayarın kurallar yazılmadan örneklerden öğrenmesi.",
      en: "Computers learning from examples instead of hand-written rules.",
    },
    long: {
      tr: "Programcı her durumu tek tek kodlamak yerine sisteme çok sayıda örnek gösterir; sistem örüntüleri kendisi bulur. Spam filtreleri, öneri sistemleri ve dil modelleri makine öğrenmesinin örnekleridir.",
      en: "Instead of coding every case by hand, a programmer shows the system many examples and it finds the patterns itself. Spam filters, recommendation systems and language models are all examples.",
    },
    match: { tr: ["makine öğrenme*"], en: ["machine learning"] },
  },
  {
    slug: "uretken-yapay-zeka",
    term: { tr: "Üretken yapay zekâ", en: "Generative AI" },
    short: {
      tr: "Metin, görsel, ses ya da kod gibi yeni içerik üreten yapay zekâ.",
      en: "AI that creates new content such as text, images, audio or code.",
    },
    long: {
      tr: "Sınıflandırma ya da tahmin yapan eski sistemlerden farklı olarak yeni içerik ortaya çıkarır. ChatGPT'nin 2022 sonunda çıkışıyla yaygınlaştı; bugün sektördeki yatırımların büyük kısmı bu alana gidiyor.",
      en: "Unlike older systems that classify or predict, it produces new content. It took off with ChatGPT's launch in late 2022, and most of the industry's investment now goes here.",
    },
    match: {
      tr: ["üretken yapay zek*", "generative AI"],
      en: ["generative AI", "GenAI"],
    },
  },
  {
    slug: "hizalama",
    term: { tr: "Hizalama (alignment)", en: "Alignment" },
    short: {
      tr: "Yapay zekânın insanların niyet ve değerlerine uygun davranmasını sağlama çalışması.",
      en: "Work to make AI behave in line with human intentions and values.",
    },
    long: {
      tr: "Bir modelin zararlı talepleri reddetmesi, dürüst olması ve kendisinden isteneni doğru anlaması hizalama konusudur. Model ne kadar güçlenirse bu çalışmanın önemi o kadar artar; yapay zekâ güvenliği araştırmalarının merkezindedir.",
      en: "Refusing harmful requests, being honest and correctly understanding what was asked are all alignment questions. The more powerful a model gets, the more this matters; it is central to AI safety research.",
    },
    match: { tr: ["hizalama*"], en: ["alignment"] },
  },
  {
    slug: "rlhf",
    term: { tr: "RLHF", en: "RLHF" },
    short: {
      tr: "Modeli insanların hangi yanıtı daha iyi bulduğuna göre eğiten yöntem.",
      en: "Training a model based on which answers people rate as better.",
    },
    long: {
      tr: "Reinforcement Learning from Human Feedback (insan geri bildirimiyle pekiştirmeli öğrenme). İnsanlar modelin farklı yanıtlarını karşılaştırıp puanlar, model daha çok beğenilen yanıtları vermeyi öğrenir. ChatGPT'yi kullanışlı hâle getiren adımlardan biri buydu.",
      en: "Reinforcement Learning from Human Feedback. People compare and rate a model's answers, and the model learns to give the kind people prefer. It was one of the steps that made ChatGPT useful.",
    },
    match: { tr: ["RLHF"], en: ["RLHF"] },
  },
  {
    slug: "sohbet-botu",
    term: { tr: "Sohbet botu (chatbot)", en: "Chatbot" },
    short: {
      tr: "Yazışarak ya da konuşarak soru sorabildiğiniz yapay zekâ uygulaması.",
      en: "An AI app you can ask questions by typing or talking.",
    },
    long: {
      tr: "ChatGPT, Claude, Gemini ve Copilot en bilinen örnekleridir. Arkalarında bir dil modeli çalışır; uygulama sohbet geçmişini, dosya yüklemeyi ve web aramasını bu modele bağlar.",
      en: "ChatGPT, Claude, Gemini and Copilot are the best-known examples. A language model runs behind each one, and the app connects it to chat history, file uploads and web search.",
    },
    match: { tr: ["sohbet bot*", "chatbot*"], en: ["chatbot*"] },
  },
  {
    slug: "sentetik-veri",
    term: { tr: "Sentetik veri", en: "Synthetic data" },
    short: {
      tr: "Gerçek dünyadan toplanmayıp yapay zekâ ile üretilmiş eğitim verisi.",
      en: "Training data generated by AI rather than collected from the real world.",
    },
    long: {
      tr: "İnternetteki kaliteli metinler tükenmeye yaklaştıkça şirketler modelleri, başka modellerin ürettiği örneklerle de eğitiyor. Doğru kullanılırsa ucuz ve bol veri sağlar; dikkatsiz kullanılırsa modelin hatalarını çoğaltabilir.",
      en: "As high-quality text on the web runs short, companies also train models on examples produced by other models. Used well it is cheap and plentiful; used carelessly it can amplify a model's mistakes.",
    },
    match: { tr: ["sentetik veri*"], en: ["synthetic data"] },
  },
  {
    slug: "acik-kaynak",
    term: { tr: "Açık kaynak", en: "Open source" },
    short: {
      tr: "Kodunun (ve modellerde çoğu zaman ağırlıklarının) herkese açık paylaşılması.",
      en: "Sharing code (and for models, often the weights) openly with everyone.",
    },
    long: {
      tr: 'Yazılımda kaynak kodunun herkesin görüp değiştirebileceği şekilde yayımlanması demektir. Yapay zekâ haberlerinde genelde ağırlıkları indirilebilen modeller için kullanılır; ancak eğitim verisi ve kodu da paylaşılmadıkça bu modellere daha doğru olarak "açık ağırlıklı" denir.',
      en: 'In software it means publishing source code so anyone can read and change it. In AI news it usually refers to models whose weights can be downloaded, though unless the training data and code are shared too, "open-weight" is the more accurate term.',
    },
    match: { tr: ["açık kaynak*"], en: ["open-source", "open source"] },
  },
];

/** Alfabetik sıra (Türkçe kurallarıyla, terimin Türkçe adına göre). */
export const GLOSSARY_SORTED = [...GLOSSARY].sort((a, b) =>
  a.term.tr.localeCompare(b.term.tr, "tr"),
);

type Lang = "tr" | "en";

const LETTER = "\\p{L}\\p{N}";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Türkçe büyük/küçük karşılıklarıyla tek harf için karakter sınıfı. */
function charClass(ch: string): string {
  const pairs: Record<string, string> = { i: "iIİ", ı: "ıI", İ: "iİ", I: "iIıİ" };
  if (pairs[ch]) return `[${pairs[ch]}]`;
  const lower = ch.toLocaleLowerCase("tr");
  const upper = ch.toLocaleUpperCase("tr");
  if (lower === upper) return escape(ch);
  return `[${lower}${upper}]`;
}

function patternSource(form: string): string {
  const stem = form.endsWith("*");
  const word = stem ? form.slice(0, -1) : form;
  const exact = !word.includes(" ") && (word.match(/[A-Z]/g)?.length ?? 0) >= 2;
  const body = exact
    ? escape(word)
    : [...word].map((ch) => (ch === " " ? "[\\s\\u00a0]+" : charClass(ch))).join("");
  return `(?<![${LETTER}])${body}${stem ? `[\\p{L}]*` : `(?![${LETTER}])`}`;
}

type Matcher = { regex: RegExp; owners: GlossaryEntry[] };
const matchers: Partial<Record<Lang, Matcher>> = {};

function matcher(lang: Lang): Matcher {
  const cached = matchers[lang];
  if (cached) return cached;
  const forms = GLOSSARY.flatMap((entry) =>
    entry.match[lang].map((form) => ({ form, entry })),
  ).sort((a, b) => b.form.length - a.form.length);
  const regex = new RegExp(forms.map(({ form }) => `(${patternSource(form)})`).join("|"), "gu");
  const built = { regex, owners: forms.map(({ entry }) => entry) };
  matchers[lang] = built;
  return built;
}

export type GlossaryPiece = string | { text: string; entry: GlossaryEntry };

/**
 * Metni sözlük terimlerine göre parçalar. Her terim metinde yalnız ilk
 * geçtiği yerde işaretlenir; böylece paragraf altı çizili kelimelerle dolmaz.
 */
export function splitGlossary(text: string, lang: Lang): GlossaryPiece[] {
  const { regex, owners } = matcher(lang);
  const seen = new Set<string>();
  const pieces: GlossaryPiece[] = [];
  let last = 0;
  regex.lastIndex = 0;
  for (const m of text.matchAll(regex)) {
    const group = m.findIndex((value, i) => i > 0 && value !== undefined);
    const entry = owners[group - 1];
    if (!entry || seen.has(entry.slug)) continue;
    seen.add(entry.slug);
    const start = m.index ?? 0;
    if (start > last) pieces.push(text.slice(last, start));
    pieces.push({ text: m[0], entry });
    last = start + m[0].length;
  }
  if (last < text.length) pieces.push(text.slice(last));
  return pieces;
}
