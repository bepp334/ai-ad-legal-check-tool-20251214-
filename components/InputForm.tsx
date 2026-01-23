
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { AdCheckInput, MAX_AD_IMAGES } from '../types';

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
  
  const [adImages, setAdImages] = useState<File[]>([]);
  const [adImagesBase64, setAdImagesBase64] = useState<string[]>([]);
  const [adImagePreviews, setAdImagePreviews] = useState<string[]>([]);
  
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [newReferenceUrl, setNewReferenceUrl] = useState<string>('');
  const [clientSharedInfo, setClientSharedInfo] = useState<string>('');
  const [isChatCommerceMode, setIsChatCommerceMode] = useState<boolean>(false);
  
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

  const handleAdImagesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const selectedFiles = Array.from(files).slice(0, MAX_AD_IMAGES - adImages.length);
      const newFiles = [...adImages, ...selectedFiles].slice(0, MAX_AD_IMAGES);
      setAdImages(newFiles);
      
      const newBase64Strings: string[] = [];
      const newPreviews: string[] = [];
      let filesProcessed = 0;

      if (newFiles.length === 0) {
        setAdImagesBase64([]);
        setAdImagePreviews([]);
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
              setAdImagesBase64(newBase64Strings);
              setAdImagePreviews(newPreviews);
            }
          };
          reader.readAsDataURL(file);
        } else {
            alert("画像ファイルのみアップロードしてください (PNG, JPG など).");
            filesProcessed++;
             if (filesProcessed === newFiles.length && newBase64Strings.length === 0 && newPreviews.length === 0) {
                setAdImagesBase64([]);
                setAdImagePreviews([]);
            }
        }
      });
    }
  };
  
  const removeAdImage = (index: number) => {
    setAdImages(prev => prev.filter((_, i) => i !== index));
    setAdImagesBase64(prev => prev.filter((_, i) => i !== index));
    setAdImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  // クリップボードからの画像貼り付け処理
  const imageSectionRef = useRef<HTMLDivElement>(null);
  const [isImageSectionFocused, setIsImageSectionFocused] = useState(false);

  useEffect(() => {
    const handlePaste = async (event: ClipboardEvent) => {
      const clipboardData = event.clipboardData;
      if (!clipboardData) return;

      const items = Array.from(clipboardData.items);
      const imageItems = items.filter(item => item.type.startsWith('image/'));

      if (imageItems.length === 0) return;

      // テキスト入力欄（textareaやinput）にフォーカスがある場合は、通常のペースト動作を許可（画像貼り付けは無視）
      const activeElement = document.activeElement;
      const isTextInputFocused = activeElement && (
        (activeElement.tagName === 'INPUT' && (activeElement as HTMLInputElement).type !== 'file') || 
        activeElement.tagName === 'TEXTAREA' ||
        (activeElement instanceof HTMLElement && activeElement.isContentEditable && activeElement.closest('textarea, input[type="text"], input[type="url"]'))
      );

      // テキスト入力欄にフォーカスがある場合は、画像貼り付けを無視（通常のテキストペーストを許可）
      if (isTextInputFocused) {
        return;
      }

      // 画像セクションが表示されているか確認
      if (!imageSectionRef.current) return;

      // 画像が含まれている場合は、デフォルトのペースト動作を防止して画像を追加
      event.preventDefault();

      let addedCount = 0;
      for (const item of imageItems) {
        if (adImagesBase64.length >= MAX_AD_IMAGES) {
          alert(`広告画像は最大${MAX_AD_IMAGES}枚までです。`);
          break;
        }

        const file = item.getAsFile();
        if (!file) continue;

        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = reader.result as string;
          setAdImagesBase64(prev => [...prev, base64String]);
          setAdImagePreviews(prev => [...prev, base64String]);
          // Fileオブジェクトも追加（削除機能のために）
          setAdImages(prev => [...prev, file]);
          addedCount++;
          
          // 画像が追加されたことを視覚的にフィードバック
          if (addedCount === imageItems.length) {
            // 画像セクションをハイライト
            if (imageSectionRef.current) {
              imageSectionRef.current.style.transition = 'all 0.3s';
              imageSectionRef.current.style.transform = 'scale(1.02)';
              setTimeout(() => {
                if (imageSectionRef.current) {
                  imageSectionRef.current.style.transform = 'scale(1)';
                }
              }, 300);
            }
          }
        };
        reader.readAsDataURL(file);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [adImagesBase64.length]);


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
    const isAdImagesProvided = adImagesBase64.length > 0;
    const isUrlProvided = referenceUrls.length > 0;
    const isClientInfoProvided = clientSharedInfo.trim() !== '';

    // 入力チェック: 少なくとも何らかの情報が入力されていること
    if (!isDirectTextProvided && !isCsvFileProvided && !isAdImagesProvided && !isUrlProvided && !isClientInfoProvided) {
        alert("チェックを行うための情報を少なくとも1つ入力してください（広告テキスト、画像、URL、またはクライアント共有情報）。");
        return;
    }

    onSubmit({
      adTextDirect: isDirectTextProvided ? adTextDirect : '',
      adTextCsvFileContent: isCsvFileProvided ? adTextCsvFileContent : null,
      adImagesBase64: adImagesBase64.length > 0 ? adImagesBase64 : null,
      referenceUrls: referenceUrls.join(','),
      clientSharedInfo,
      isChatCommerceMode,
    });
  }, [onSubmit, adTextSource, adTextDirect, adTextCsvFileContent, adImagesBase64, referenceUrls, clientSharedInfo, isChatCommerceMode, newReferenceUrl]);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-white mb-2">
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
              className="form-radio h-4 w-4 text-purple-600 bg-slate-700 border-slate-600 focus:ring-purple-500"
            />
            <span className="text-white">直接入力</span>
          </label>
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="radio"
              name="adTextSource"
              value="csv"
              checked={adTextSource === 'csv'}
              onChange={handleAdTextSourceChange}
              className="form-radio h-4 w-4 text-purple-600 bg-slate-700 border-slate-600 focus:ring-purple-500"
            />
            <span className="text-white">CSVファイル</span>
          </label>
        </div>

        {adTextSource === 'direct' && (
          <div>
            <label htmlFor="adTextDirect" className="block text-sm font-medium text-white mb-1">
              広告テキスト (直接入力)
            </label>
            <textarea
              id="adTextDirect"
              value={adTextDirect}
              onChange={(e) => setAdTextDirect(e.target.value)}
              rows={5}
              className="w-full p-3 bg-white border-2 border-gray-400 rounded-md shadow-md focus:ring-2 focus:ring-purple-500 focus:border-purple-600 text-gray-900 placeholder-gray-500 font-medium"
              placeholder="広告テキスト、URL、クライアント共有情報をここに入力します。"
            />
          </div>
        )}

        {adTextSource === 'csv' && (
          <div>
            <label htmlFor="adTextCsvFile" className="block text-sm font-medium text-white mb-1">
              広告テキスト (CSVファイル)
            </label>
            <p className="text-sm text-white mb-2 font-semibold bg-yellow-600 p-2 rounded">
              CSVファイルの場合はタブローからデータを取得する必要があるので、不便です。
            </p>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-600 border-dashed rounded-md">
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
      
      <div 
        ref={imageSectionRef}
        tabIndex={0}
        onFocus={() => setIsImageSectionFocused(true)}
        onBlur={() => setIsImageSectionFocused(false)}
        onClick={() => imageSectionRef.current?.focus()}
        className={`p-4 rounded-lg border-2 transition-all ${
          isImageSectionFocused 
            ? 'border-purple-500 bg-purple-50/10' 
            : 'border-gray-400 bg-transparent'
        }`}
      >
        <label htmlFor="adImages" className="block text-sm font-medium text-white mb-1">
          広告画像 (最大{MAX_AD_IMAGES}枚)
        </label>
        <p className="text-sm text-white mb-2 font-bold bg-blue-600 p-2 rounded">
          💡 画像をコピーして、どこでもCtrl+V（Mac: Cmd+V）でペーストできます（テキスト入力欄以外）
        </p>
        <p className="text-xs text-slate-200 mb-2">
          メッセージブロックのスクリーンショット、またはクリエイティブ画像を入力してください
        </p>
        <input
          id="adImages"
          type="file"
          multiple
          accept="image/png, image/jpeg, image/webp"
          onChange={handleAdImagesChange}
          className="w-full text-sm text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-700"
          disabled={adImages.length >= MAX_AD_IMAGES}
        />
        {adImagePreviews.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3 border-2 border-gray-400 p-4 rounded-lg bg-gray-50">
            {adImagePreviews.map((preview, index) => (
              <div key={index} className="relative">
                <img src={preview} alt={`広告画像プレビュー ${index + 1}`} className="h-36 w-auto object-contain border-2 border-gray-500 rounded-lg shadow-lg"/>
                <button
                  type="button"
                  onClick={() => removeAdImage(index)}
                  className="absolute top-0 right-0 bg-red-600 text-white rounded-full p-1.5 text-sm leading-none hover:bg-red-700 font-bold shadow-lg"
                  aria-label={`広告画像 ${index + 1} を削除`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <label htmlFor="referenceUrls" className="block text-sm font-medium text-white mb-1">
          参照URL (最大{MAX_REFERENCE_URLS}個)
        </label>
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
            className="flex-1 p-3 bg-white border-2 border-gray-400 rounded-md shadow-md focus:ring-2 focus:ring-purple-500 focus:border-purple-600 text-gray-900 placeholder-gray-500 font-medium"
            disabled={referenceUrls.length >= MAX_REFERENCE_URLS}
          />
          <button
            type="button"
            onClick={addReferenceUrl}
            disabled={referenceUrls.length >= MAX_REFERENCE_URLS || !newReferenceUrl.trim()}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold rounded-md transition duration-150 ease-in-out"
          >
            追加
          </button>
        </div>
        {referenceUrls.length > 0 && (
          <div className="mt-2 space-y-2">
            {referenceUrls.map((url, index) => (
              <div key={index} className="flex items-center gap-2 p-3 bg-white border-2 border-gray-400 rounded-md shadow-sm">
                <span className="flex-1 text-sm text-gray-900 break-all font-medium">{url}</span>
                <button
                  type="button"
                  onClick={() => removeReferenceUrl(index)}
                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded transition duration-150 ease-in-out"
                >
                  削除
                </button>
              </div>
            ))}
          </div>
        )}
        {referenceUrls.length >= MAX_REFERENCE_URLS && (
          <p className="mt-2 text-sm text-yellow-700 font-semibold bg-yellow-50 p-2 rounded border border-yellow-300">
            最大{MAX_REFERENCE_URLS}個まで入力できます（URL contextツールの制限に合わせています）
          </p>
        )}
      </div>

      <div>
        <div className="flex justify-between items-center mb-1">
          <label htmlFor="clientSharedInfo" className="block text-sm font-medium text-white">
            クライアント共有情報・Web非公開情報 (任意)
          </label>
        </div>
        <div className="mb-2 text-xs">
          <a 
            href="https://www.notion.so/zeals-ai/AI-Ver2-2afd8ab456c081359572e583800c7b84?source=copy_link#2b9d8ab456c0806ebcc5e8943b653cd0" 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-purple-400 hover:text-purple-300 underline flex items-center"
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
          className="w-full p-3 bg-white border-2 border-gray-400 rounded-md shadow-md focus:ring-2 focus:ring-purple-500 focus:border-purple-600 text-gray-900 placeholder-gray-500 font-medium"
          placeholder="クライアントからの補足情報や、Webに掲載されていない情報をここに入力してください。"
        />
      </div>

      <div className="bg-purple-50 border-2 border-purple-300 rounded-lg p-4">
        <label className="flex items-center space-x-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isChatCommerceMode}
            onChange={(e) => setIsChatCommerceMode(e.target.checked)}
            className="form-checkbox h-5 w-5 text-purple-600 bg-white border-gray-400 rounded focus:ring-purple-500 focus:ring-offset-2"
          />
          <div className="flex-1">
            <span className="text-gray-900 font-bold text-base">
              ポップアップ・リッチメニュー・背景画像モード
            </span>
            <p className="text-sm text-gray-700 mt-1 font-medium">
              チャットコマース特有の表現（「LINEで無料診断」「カンタン30秒」「あなたに合った〇〇」等）を除外してチェックします。
            </p>
          </div>
        </label>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex justify-center py-4 px-4 border-2 border-transparent rounded-lg shadow-lg hover:shadow-xl text-lg font-bold text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 transition-all"
      >
        {isLoading ? '処理中...' : '広告チェックを開始'}
      </button>
    </form>
  );
};
