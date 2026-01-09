
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { AdCheckInput, MAX_AD_TEXT_IMAGES, MAX_AD_CREATIVE_IMAGES } from '../types';

interface InputFormProps {
  onSubmit: (data: AdCheckInput) => void;
  isLoading: boolean;
}

type AdTextSourceType = 'direct' | 'csv';

export const InputForm: React.FC<InputFormProps> = ({ onSubmit, isLoading }) => {
  const [adTextSource, setAdTextSource] = useState<AdTextSourceType>('direct');
  const [adTextDirect, setAdTextDirect] = useState<string>('');
  const [adTextCsvFile, setAdTextCsvFile] = useState<File | null>(null);
  const [adTextCsvFileContent, setAdTextCsvFileContent] = useState<string | null>(null);
  
  const [adTextImages, setAdTextImages] = useState<File[]>([]);
  const [adTextImagesBase64, setAdTextImagesBase64] = useState<string[]>([]);
  const [adTextImagePreviews, setAdTextImagePreviews] = useState<string[]>([]);

  const [adCreativeImageFiles, setAdCreativeImageFiles] = useState<File[]>([]);
  const [adCreativeImagesBase64, setAdCreativeImagesBase64] = useState<string[]>([]);
  const [adCreativeImagePreviews, setAdCreativeImagePreviews] = useState<string[]>([]);
  
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [newReferenceUrl, setNewReferenceUrl] = useState<string>('');
  const [clientSharedInfo, setClientSharedInfo] = useState<string>('');
  
  const MAX_REFERENCE_URLS = 20; // URL contextツールの制限に合わせて20個まで
  
  const [csvFileName, setCsvFileName] = useState<string>('');

  const handleAdTextSourceChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setAdTextSource(event.target.value as AdTextSourceType);
    // Reset other source when switching
    if (event.target.value === 'direct') {
        setAdTextCsvFile(null);
        setAdTextCsvFileContent(null);
        setCsvFileName('');
    } else {
        setAdTextDirect('');
    }
  };

  const handleCsvFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setAdTextCsvFile(file);
      setCsvFileName(file.name);
      const reader = new FileReader();
      reader.onload = (e) => {
        setAdTextCsvFileContent(e.target?.result as string);
      };
      reader.readAsText(file);
    } else {
      setAdTextCsvFile(null);
      setAdTextCsvFileContent(null);
      setCsvFileName('');
    }
  };

  const handleAdTextImagesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const selectedFiles = Array.from(files).slice(0, MAX_AD_TEXT_IMAGES - adTextImages.length);
      const newFiles = [...adTextImages, ...selectedFiles].slice(0, MAX_AD_TEXT_IMAGES);
      setAdTextImages(newFiles);
      
      const newBase64Strings: string[] = [];
      const newPreviews: string[] = [];
      let filesProcessed = 0;

      if (newFiles.length === 0) {
        setAdTextImagesBase64([]);
        setAdTextImagePreviews([]);
        return;
      }
      
      newFiles.forEach(file => {
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onloadend = () => {
            newBase64Strings.push(reader.result as string);
            newPreviews.push(reader.result as string);
            filesProcessed++;
            if (filesProcessed === newFiles.length) {
              setAdTextImagesBase64(newBase64Strings);
              setAdTextImagePreviews(newPreviews);
            }
          };
          reader.readAsDataURL(file);
        } else {
            alert("画像ファイルのみアップロードしてください (PNG, JPG など).");
            filesProcessed++;
             if (filesProcessed === newFiles.length && newBase64Strings.length === 0 && newPreviews.length === 0) {
                setAdTextImagesBase64([]);
                setAdTextImagePreviews([]);
            }
        }
      });
    }
  };
  
  const removeAdTextImage = (index: number) => {
    setAdTextImages(prev => prev.filter((_, i) => i !== index));
    setAdTextImagesBase64(prev => prev.filter((_, i) => i !== index));
    setAdTextImagePreviews(prev => prev.filter((_, i) => i !== index));
  };


  const handleCreativeImageFilesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
        const selectedFiles = Array.from(files).slice(0, MAX_AD_CREATIVE_IMAGES - adCreativeImageFiles.length);
        const newFiles = [...adCreativeImageFiles, ...selectedFiles].slice(0, MAX_AD_CREATIVE_IMAGES);
        setAdCreativeImageFiles(newFiles);

        const newBase64Strings: string[] = [];
        const newPreviews: string[] = [];
        let filesProcessed = 0;

        if (newFiles.length === 0) {
            setAdCreativeImagesBase64([]);
            setAdCreativeImagePreviews([]);
            return;
        }

        newFiles.forEach(file => {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onloadend = () => {
                    newBase64Strings.push(reader.result as string);
                    newPreviews.push(reader.result as string);
                    filesProcessed++;
                    if (filesProcessed === newFiles.length) {
                        setAdCreativeImagesBase64(newBase64Strings);
                        setAdCreativeImagePreviews(newPreviews);
                    }
                };
                reader.readAsDataURL(file);
            } else {
                alert("有効な画像ファイルをアップロードしてください (PNG, JPG など).");
                filesProcessed++;
                if (filesProcessed === newFiles.length && newBase64Strings.length === 0 && newPreviews.length === 0) {
                    setAdCreativeImagesBase64([]);
                    setAdCreativeImagePreviews([]);
                }
            }
        });
    }
  };

  const removeCreativeImage = (index: number) => {
    setAdCreativeImageFiles(prev => prev.filter((_, i) => i !== index));
    setAdCreativeImagesBase64(prev => prev.filter((_, i) => i !== index));
    setAdCreativeImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  // クリップボードから画像を追加する共通関数
  const addImageFromClipboard = useCallback((imageData: string, targetSection: 'adText' | 'creative') => {
    if (targetSection === 'adText') {
      if (adTextImages.length >= MAX_AD_TEXT_IMAGES) {
        alert(`広告テキスト画像は最大${MAX_AD_TEXT_IMAGES}枚までです。`);
        return;
      }
      setAdTextImagesBase64(prev => [...prev, imageData]);
      setAdTextImagePreviews(prev => [...prev, imageData]);
      // Fileオブジェクトは作成できないため、base64のみ保存
      // 必要に応じて、ダミーのFileオブジェクトを作成することも可能
    } else {
      if (adCreativeImageFiles.length >= MAX_AD_CREATIVE_IMAGES) {
        alert(`広告クリエイティブ画像は最大${MAX_AD_CREATIVE_IMAGES}枚までです。`);
        return;
      }
      setAdCreativeImagesBase64(prev => [...prev, imageData]);
      setAdCreativeImagePreviews(prev => [...prev, imageData]);
    }
  }, [adTextImages.length, adCreativeImageFiles.length]);

  // クリップボードからの画像ペースト処理
  useEffect(() => {
    const handlePaste = async (event: ClipboardEvent) => {
      const clipboardData = event.clipboardData;
      if (!clipboardData) return;

      const items = Array.from(clipboardData.items);
      const imageItems = items.filter(item => item.type.startsWith('image/'));

      if (imageItems.length === 0) return;

      // テキスト入力欄にフォーカスがある場合はペーストを無視
      const activeElement = document.activeElement;
      if (activeElement && (
        activeElement.tagName === 'INPUT' || 
        activeElement.tagName === 'TEXTAREA' ||
        (activeElement instanceof HTMLElement && activeElement.isContentEditable)
      )) {
        return;
      }

      event.preventDefault();

      for (const item of imageItems) {
        const file = item.getAsFile();
        if (!file) continue;

        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = reader.result as string;
          
          // どのセクションに追加するか判定
          // 広告テキスト画像セクションが既に画像を持っている場合は広告テキスト画像に追加
          // それ以外は広告クリエイティブ画像に追加
          const adTextSection = document.getElementById('adTextImages');
          const creativeSection = document.getElementById('adCreativeImageFiles');
          
          let targetSection: 'adText' | 'creative' = 'creative';
          
          // 広告テキスト画像セクションが存在し、まだ上限に達していない場合は広告テキスト画像に追加
          // それ以外は広告クリエイティブ画像に追加
          if (adTextSection && adTextImages.length < MAX_AD_TEXT_IMAGES) {
            // 広告テキスト画像セクションが画面の上半分にある場合は広告テキスト画像に追加
            const adTextRect = adTextSection.getBoundingClientRect();
            const viewportHeight = window.innerHeight;
            
            // 広告テキスト画像セクションが画面の上半分にある場合は広告テキスト画像に追加
            if (adTextRect.top < viewportHeight / 2) {
              targetSection = 'adText';
            }
          }
          
          addImageFromClipboard(base64String, targetSection);
        };
        reader.readAsDataURL(file);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [addImageFromClipboard]);

  const addReferenceUrl = () => {
    const trimmedUrl = newReferenceUrl.trim();
    if (!trimmedUrl) return;
    
    // URL形式の検証
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      alert('URLは http:// または https:// で始まる必要があります。');
      return;
    }
    
    if (referenceUrls.length >= MAX_REFERENCE_URLS) {
      alert(`参照URLは最大${MAX_REFERENCE_URLS}個まで入力できます。`);
      return;
    }
    
    if (referenceUrls.includes(trimmedUrl)) {
      alert('このURLは既に追加されています。');
      return;
    }
    
    setReferenceUrls(prev => [...prev, trimmedUrl]);
    setNewReferenceUrl('');
  };

  const removeReferenceUrl = (index: number) => {
    setReferenceUrls(prev => prev.filter((_, i) => i !== index));
  };


  const handleSubmit = useCallback((event: React.FormEvent) => {
    event.preventDefault();
    const isDirectTextProvided = adTextSource === 'direct' && adTextDirect.trim() !== '';
    const isCsvFileProvided = adTextSource === 'csv' && adTextCsvFileContent;
    const isAdTextImagesProvided = adTextImagesBase64.length > 0;
    const isCreativeImagesProvided = adCreativeImagesBase64.length > 0;
    const isUrlProvided = referenceUrls.length > 0;
    const isClientInfoProvided = clientSharedInfo.trim() !== '';

    // 入力チェック: 少なくとも何らかの情報が入力されていること
    if (!isDirectTextProvided && !isCsvFileProvided && !isAdTextImagesProvided && !isCreativeImagesProvided && !isUrlProvided && !isClientInfoProvided) {
        alert("チェックを行うための情報を少なくとも1つ入力してください（広告テキスト、画像、URL、またはクライアント共有情報）。");
        return;
    }

    onSubmit({
      adTextDirect: isDirectTextProvided ? adTextDirect : '',
      adTextCsvFileContent: isCsvFileProvided ? adTextCsvFileContent : null,
      adTextImagesBase64: isAdTextImagesProvided ? adTextImagesBase64 : null,
      adCreativeImagesBase64: adCreativeImagesBase64.length > 0 ? adCreativeImagesBase64 : null,
      referenceUrls: referenceUrls.join(','),
      clientSharedInfo,
    });
  }, [onSubmit, adTextSource, adTextDirect, adTextCsvFileContent, adTextImagesBase64, adCreativeImagesBase64, referenceUrls, clientSharedInfo, newReferenceUrl]);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-900 mb-2 font-semibold">
          広告テキスト入力方法を選択
        </label>
        <div className="flex items-center space-x-4 mb-3">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="radio"
              name="adTextSource"
              value="direct"
              checked={adTextSource === 'direct'}
              onChange={handleAdTextSourceChange}
              className="form-radio h-4 w-4 text-blue-600 bg-white border-gray-300 focus:ring-blue-500"
            />
            <span className="text-gray-700 font-medium">直接入力</span>
          </label>
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="radio"
              name="adTextSource"
              value="csv"
              checked={adTextSource === 'csv'}
              onChange={handleAdTextSourceChange}
              className="form-radio h-4 w-4 text-blue-600 bg-white border-gray-300 focus:ring-blue-500"
            />
            <span className="text-gray-700 font-medium">CSVファイル</span>
          </label>
        </div>
        <p className="text-xs text-gray-500 mb-3 italic">基本的には直接入力を推奨します。CSVファイルの場合はタブローからデータを取得する必要があるので、直接の入力が手間がかからずおすすめです。</p>

        {adTextSource === 'direct' && (
          <div>
            <label htmlFor="adTextDirect" className="block text-sm font-medium text-gray-900 mb-1 font-semibold">
              広告テキスト (直接入力)
            </label>
            <textarea
              id="adTextDirect"
              value={adTextDirect}
              onChange={(e) => setAdTextDirect(e.target.value)}
              rows={5}
              className="w-full p-3 bg-white border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 placeholder-gray-400"
              placeholder="シナリオのメッセージブロックのテキストをすべてここにコピペしてください"
            />
          </div>
        )}

        {adTextSource === 'csv' && (
          <div>
            <label htmlFor="adTextCsvFile" className="block text-sm font-medium text-gray-900 mb-1 font-semibold">
              広告テキスト (CSVファイル)
            </label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md bg-gray-50">
              <div className="space-y-1 text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                  <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <div className="flex text-sm text-gray-600">
                  <label htmlFor="adTextCsvFile" className="relative cursor-pointer bg-blue-600 rounded-md font-medium text-white hover:bg-blue-700 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-50 focus-within:ring-blue-500 px-3 py-1 shadow-sm">
                    <span>ファイルをアップロード</span>
                    <input id="adTextCsvFile" name="adTextCsvFile" type="file" className="sr-only" accept=".csv" onChange={handleCsvFileChange} />
                  </label>
                  <p className="pl-1 self-center">またはドラッグ＆ドロップ</p>
                </div>
                <p className="text-xs text-gray-500">CSV 最大10MB</p>
                {csvFileName && <p className="text-sm text-gray-700 mt-2 font-medium">選択中: {csvFileName}</p>}
              </div>
            </div>
          </div>
        )}
      </div>
      
      <div>
        <label htmlFor="adTextImages" className="block text-sm font-medium text-gray-900 mb-1 font-semibold">
          広告テキスト画像 (スクリーンショット等、最大{MAX_AD_TEXT_IMAGES}枚)
        </label>
        <p className="text-xs text-gray-500 mb-1 italic">広告テキストを直接入力した場合はスクリーンショットは記載不要です。直接入力もしくはスクリーンショット、どちらか一方で大丈夫です。</p>
        <p className="text-xs text-gray-500 mb-1 italic">20枚を超える場合は分割をしてチェックをしてください</p>
        <p className="text-xs text-blue-600 mb-2 font-medium">💡 画像をコピーして、このセクション内でCtrl+V（Mac: Cmd+V）でペーストできます</p>
        <input
          id="adTextImages"
          type="file"
          multiple
          accept="image/png, image/jpeg, image/webp"
          onChange={handleAdTextImagesChange}
          className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:shadow-sm"
          disabled={adTextImages.length >= MAX_AD_TEXT_IMAGES}
        />
        {adTextImagePreviews.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2 border border-gray-300 p-2 rounded-md bg-gray-50">
            {adTextImagePreviews.map((preview, index) => (
              <div key={index} className="relative">
                <img src={preview} alt={`広告テキスト画像プレビュー ${index + 1}`} className="h-24 w-auto object-contain border border-gray-300 rounded shadow-sm"/>
                <button
                  type="button"
                  onClick={() => removeAdTextImage(index)}
                  className="absolute top-0 right-0 bg-red-500 text-white rounded-full p-0.5 text-xs leading-none hover:bg-red-600"
                  aria-label={`広告テキスト画像 ${index + 1} を削除`}
                >
                  X
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <hr className="border-gray-300 my-4" />

      <div>
        <label htmlFor="adCreativeImageFiles" className="block text-sm font-medium text-gray-900 mb-1 font-semibold">
          広告クリエイティブ画像 (PNG, JPGなど、最大{MAX_AD_CREATIVE_IMAGES}枚)
        </label>
        <p className="text-xs text-gray-500 mb-1 italic">20枚を超える場合は分割をしてチェックをしてください</p>
        <p className="text-xs text-blue-600 mb-2 font-medium">💡 画像をコピーして、このセクション内でCtrl+V（Mac: Cmd+V）でペーストできます</p>
        <input
          id="adCreativeImageFiles"
          type="file"
          multiple
          accept="image/png, image/jpeg, image/webp"
          onChange={handleCreativeImageFilesChange}
          className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:shadow-sm"
          disabled={adCreativeImageFiles.length >= MAX_AD_CREATIVE_IMAGES}
        />
        {adCreativeImagePreviews.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2 border border-gray-300 p-2 rounded-md bg-gray-50">
                {adCreativeImagePreviews.map((preview, index) => (
                    <div key={`creative-${index}`} className="relative">
                        <img src={preview} alt={`広告クリエイティブプレビュー ${index + 1}`} className="h-24 w-auto object-contain border border-gray-300 rounded shadow-sm"/>
                        <button
                          type="button"
                          onClick={() => removeCreativeImage(index)}
                          className="absolute top-0 right-0 bg-red-500 text-white rounded-full p-0.5 text-xs leading-none hover:bg-red-600"
                          aria-label={`広告クリエイティブ画像 ${index + 1} を削除`}
                        >
                            X
                        </button>
                    </div>
                ))}
            </div>
        )}
      </div>

      <div>
        <label htmlFor="referenceUrls" className="block text-sm font-medium text-gray-900 mb-1 font-semibold">
          参照URL (最大{MAX_REFERENCE_URLS}個)
        </label>
        <p className="text-xs text-gray-500 mb-2 italic">URLを入れたら追加ボタンを押してください。</p>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={newReferenceUrl}
            onChange={(e) => setNewReferenceUrl(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addReferenceUrl();
              }
            }}
            placeholder="https://example.com/product"
            className="flex-1 p-3 bg-white border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 placeholder-gray-400"
            disabled={referenceUrls.length >= MAX_REFERENCE_URLS}
          />
          <button
            type="button"
            onClick={addReferenceUrl}
            disabled={referenceUrls.length >= MAX_REFERENCE_URLS || !newReferenceUrl.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-md transition duration-150 ease-in-out shadow-sm hover:shadow-md"
          >
            追加
          </button>
        </div>
        {referenceUrls.length > 0 && (
          <div className="mt-2 space-y-2">
            {referenceUrls.map((url, index) => (
              <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 border border-gray-300 rounded-md shadow-sm">
                <span className="flex-1 text-sm text-gray-800 break-all font-medium">{url}</span>
                <button
                  type="button"
                  onClick={() => removeReferenceUrl(index)}
                  className="px-2 py-1 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded transition duration-150 ease-in-out shadow-sm"
                >
                  削除
                </button>
              </div>
            ))}
          </div>
        )}
        {referenceUrls.length >= MAX_REFERENCE_URLS && (
          <p className="mt-2 text-sm text-amber-700 font-medium bg-amber-50 p-2 rounded-md border border-amber-200">
            最大{MAX_REFERENCE_URLS}個まで入力できます（URL contextツールの制限に合わせています）
          </p>
        )}
      </div>

      <div>
        <div className="flex justify-between items-center mb-1">
          <label htmlFor="clientSharedInfo" className="block text-sm font-medium text-gray-900 font-semibold">
            クライアント共有情報・Web非公開情報 (任意)
          </label>
        </div>
        <div className="mb-2 text-xs">
          <a 
            href="https://www.notion.so/zeals-ai/AI-Ver2-2afd8ab456c081359572e583800c7b84?source=copy_link#2b9d8ab456c0806ebcc5e8943b653cd0" 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-blue-600 hover:text-blue-700 underline flex items-center font-semibold"
          >
            <span className="mr-1">💡</span>
            Webに載っていない情報のテキスト化方法はこちら(Notion)
          </a>
        </div>
        <textarea
          id="clientSharedInfo"
          value={clientSharedInfo}
          onChange={(e) => setClientSharedInfo(e.target.value)}
          rows={4}
          className="w-full p-3 bg-white border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 placeholder-gray-400"
          placeholder="クライアントからの補足情報や、Webに掲載されていない情報をここに入力してください。"
        />
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm hover:shadow-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-blue-500 disabled:opacity-50 transition-colors"
      >
        {isLoading ? '処理中...' : '広告チェックを開始'}
      </button>
    </form>
  );
};
