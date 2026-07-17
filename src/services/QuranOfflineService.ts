import localforage from 'localforage';

export const QuranOfflineService = {
  store: localforage.createInstance({
    name: 'quran_db',
    storeName: 'pages',
    description: 'Offline Quran Pages',
  }),

  tafsirStore: localforage.createInstance({
    name: 'quran_db',
    storeName: 'tafsirs',
    description: 'Offline Tafsir Pages',
  }),

  async isDownloaded(): Promise<boolean> {
    const pagesCount = await this.store.length();
    const tafsirsCount = await this.tafsirStore.length();
    return pagesCount >= 604 && tafsirsCount >= 604;
  },

  async getPage(pageNumber: number): Promise<any[] | null> {
    return await this.store.getItem<any[]>(`page_${pageNumber}`);
  },

  async getTafsirPage(pageNumber: number): Promise<any[] | null> {
    return await this.tafsirStore.getItem<any[]>(`tafsir_${pageNumber}`);
  },

  async downloadQuran(onProgress: (percent: number, statusText: string) => void): Promise<void> {
    const totalPages = 604;
    let pagesDownloaded = 0;

    const fetchPage = async (pageNumber: number, retries = 3): Promise<void> => {
      try {
        const [quranRes, tafsirRes] = await Promise.all([
          fetch(`https://api.quran.com/api/v4/verses/by_page/${pageNumber}?language=ar&words=true&fields=text_uthmani,juz_number,chapter_id,hizb_number&per_page=300`),
          fetch(`https://api.quran.com/api/v4/tafsirs/16/by_page/${pageNumber}`)
        ]);
        
        if (!quranRes.ok || !tafsirRes.ok) throw new Error(`HTTP Quran:${quranRes.status} Tafsir:${tafsirRes.status}`);
        
        const quranData = await quranRes.json();
        const tafsirData = await tafsirRes.json();

        await Promise.all([
          this.store.setItem(`page_${pageNumber}`, quranData.verses),
          this.tafsirStore.setItem(`tafsir_${pageNumber}`, tafsirData.tafsirs)
        ]);
      } catch (err) {
        if (retries > 0) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          return fetchPage(pageNumber, retries - 1);
        }
        throw err;
      }
    };

    const chunkSize = 10;
    
    for (let i = 1; i <= totalPages; i += chunkSize) {
      const chunkPromises = [];
      for (let j = 0; j < chunkSize && i + j <= totalPages; j++) {
        const pageNumber = i + j;
        chunkPromises.push(fetchPage(pageNumber));
      }
      
      await Promise.all(chunkPromises);
      pagesDownloaded += chunkPromises.length;
      
      const percent = Math.floor((pagesDownloaded / totalPages) * 100);
      let statusText = `تم حفظ ${pagesDownloaded} صفحة وتفسيرها بنجاح...`;
      if (pagesDownloaded < 49) statusText = "جاري تحميل صفحات وتفسير سورة البقرة...";
      else if (pagesDownloaded > 550) statusText = "جاري الحفظ النهائي محلياً...";
      
      onProgress(percent, statusText);
    }
  },
  
  async clearQuran(): Promise<void> {
    await Promise.all([
      this.store.clear(),
      this.tafsirStore.clear()
    ]);
  }
};
