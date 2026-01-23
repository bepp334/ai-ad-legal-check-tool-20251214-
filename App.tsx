
import React, { useState, useCallback } from 'react';
import { InputForm } from './components/InputForm';
import { Stepper } from './components/Stepper';
import { StepResultDisplay } from './components/StepResultDisplay';
import { LoadingSpinner } from './components/LoadingSpinner';
import { AdCheckInput, AdCheckStep, StepKey, OCRVerificationItem, GroundingMetadata } from './types';
import { geminiService } from './services/geminiService';
import { MAIN_SYSTEM_PROMPT, KNOWLEDGE_BASE_1_REQUIRED_OUTPUT, KNOWLEDGE_BASE_2_LINE_GUIDELINES, KNOWLEDGE_BASE_3_BASIC_AD_RULES, KNOWLEDGE_BASE_4_FINANCIAL_LOAN_RULES, KNOWLEDGE_BASE_5_COSMETICS_RULES, KNOWLEDGE_BASE_6_MEDICAL_RULES } from './constants';

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<AdCheckStep>(AdCheckStep.Input);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [userInput, setUserInput] = useState<AdCheckInput | null>(null);
  
  const [step1CsvText, setStep1CsvText] = useState<string | null>(null);
  const [step1DetectedUrls, setStep1DetectedUrls] = useState<string | null>(null);
  const [step1ClientInfo, setStep1ClientInfo] = useState<string | null>(null);

  const [step2RawOcrText, setStep2RawOcrText] = useState<string | null>(null);
  const [step2NeedsVerification, setStep2NeedsVerification] = useState<boolean>(false);
  const [step2VerificationItems, setStep2VerificationItems] = useState<OCRVerificationItem[]>([]); // Keep for future detailed verification
  const [step2CorrectedOcrText, setStep2CorrectedOcrText] = useState<string | null>(null);
  
  const [finalAdText, setFinalAdText] = useState<string | null>(null);

  const [step3FactBase, setStep3FactBase] = useState<string | null>(null);
  const [step3GroundingMetadata, setStep3GroundingMetadata] = useState<GroundingMetadata | null>(null);
  const [step4FinalReport, setStep4FinalReport] = useState<string | null>(null);

  const [recheckPrompt, setRecheckPrompt] = useState<string>('');

  const KNOWN_CSV_ERROR_MESSAGE = "システムからのCSVテキスト部分の解析に失敗しました。";
  const KNOWN_OCR_ERROR_MESSAGE = "システムからのOCRテキスト部分の解析に失敗しました。";
  const KNOWN_OCR_NO_IMAGE_MESSAGE = "OCR対象の画像はありませんでした。";


  const resetState = (isFullReset: boolean = true) => {
    if (isFullReset) {
      setUserInput(null);
      setStep1CsvText(null);
      setStep1DetectedUrls(null);
      setStep1ClientInfo(null);
      setFinalAdText(null);
    }
    // Common reset for both full and re-check scenarios
    setCurrentStep(isFullReset ? AdCheckStep.Input : AdCheckStep.ProcessingStep3Step4); // Go to input or back to processing for re-check
    setIsLoading(false);
    setErrorMessage(null);
    setStep2RawOcrText(null);
    setStep2NeedsVerification(false);
    setStep2VerificationItems([]);
    setStep2CorrectedOcrText(null);
    setStep3FactBase(null);
    setStep3GroundingMetadata(null);
    setStep4FinalReport(null);
    setRecheckPrompt('');
  };
  
  const parseGeminiStage1Response = (responseText: string, isCsvInput: boolean, hasDirectTextInput: boolean, referenceUrls?: string): { csvText: string; ocrText: string } => {
    const csvTextMatch = responseText.match(/===== CSV_TEXT_START =====\s*([\s\S]*?)\s*===== CSV_TEXT_END =====/);
    const csvText = csvTextMatch ? csvTextMatch[1].trim() : KNOWN_CSV_ERROR_MESSAGE;
    setStep1CsvText(csvText);

    // 参照URLフィールドに入力されたURLを表示（事実確認用のURL）
    if (referenceUrls && referenceUrls.trim()) {
      const urls = referenceUrls
        .split(/[,\n]/)
        .map(url => url.trim())
        .filter(url => url && (url.startsWith('http://') || url.startsWith('https://')));
      
      if (urls.length > 0) {
        setStep1DetectedUrls(`参照URL（事実確認用）:\n${urls.map(url => `- ${url}`).join('\n')}`);
      } else {
        setStep1DetectedUrls("参照URLは検出されませんでした。");
      }
    } else {
      setStep1DetectedUrls("参照URLは検出されませんでした。");
    }

    if (hasDirectTextInput && !isCsvInput) { 
        const clientInfoMatch = responseText.match(/📝 検出されたクライアント共有情報:\s*([\s\S]*?)(?=\n✅ STEP1 完了)/);
        setStep1ClientInfo(clientInfoMatch ? clientInfoMatch[1].trim() : "クライアント共有情報は検出されませんでした、または解析に失敗しました。");
    } else {
        setStep1ClientInfo(null);
    }

    const ocrTextMatch = responseText.match(/===== OCR_TEXT_START =====\s*([\s\S]*?)\s*===== OCR_TEXT_END =====/);
    let rawOcr = ocrTextMatch ? ocrTextMatch[1].trim() : KNOWN_OCR_ERROR_MESSAGE;
    // Gemini may return "OCR対象の画像はありませんでした。" if no images were sent, per prompt.
    // This is a valid state, not an error in OCR parsing itself for this check.
    if (ocrTextMatch && ocrTextMatch[1].trim() === KNOWN_OCR_NO_IMAGE_MESSAGE) {
        rawOcr = KNOWN_OCR_NO_IMAGE_MESSAGE;
    }
    
    setStep2RawOcrText(rawOcr);
    setStep2CorrectedOcrText(rawOcr); 

    // OCR確認が必要な場合でも、ユーザー確認を挟まずにOCRテキストをそのまま使用して自動進行
    const verificationNeededMatch = responseText.match(/⚠️ OCR確認が必要な場合:\s*([\s\S]*?)(?=\n\n正確な文字をお教えいただければ|\n✅ STEP2 完了|\n--- 内部統合処理)/);
    if (verificationNeededMatch && verificationNeededMatch[1].includes("何と記載されていますか？") && rawOcr !== KNOWN_OCR_NO_IMAGE_MESSAGE && rawOcr !== KNOWN_OCR_ERROR_MESSAGE) {
        setStep2NeedsVerification(true);
        const questions = verificationNeededMatch[1].trim().split('\n').filter(line => line.includes("何と記載されていますか？"));
        const items: OCRVerificationItem[] = questions.map((q, index) => ({
            id: String(index),
            question: q,
            answer: ''
        }));
        setStep2VerificationItems(items);
        // ユーザー確認を挟まずに自動進行（OCRテキストをそのまま使用）
    } else {
        setStep2NeedsVerification(false);
    }
    // ユーザー確認を挟まずに自動進行するため、ReviewStep1Step2には遷移しない
    
    return { csvText, ocrText: rawOcr };
  };

  const handleStartCheck = useCallback(async (data: AdCheckInput) => {
    resetState(); 
    setUserInput(data);
    setIsLoading(true);
    setErrorMessage(null);
    setCurrentStep(AdCheckStep.ProcessingStep1Step2);

    try {
      // Stage1: 広告テキスト抽出とOCR処理
      const stage1Response = await geminiService.runStage1_AdTextAndOCR({
        mainSystemPrompt: MAIN_SYSTEM_PROMPT,
        adTextCsvFileContent: data.adTextCsvFileContent,
        adTextDirect: data.adTextDirect,
        adTextImagesBase64: data.adTextImagesBase64,
        adCreativeImagesBase64: data.adCreativeImagesBase64,
        isCsvInput: !!data.adTextCsvFileContent,
        hasDirectTextInput: !!data.adTextDirect.trim(),
      });
      
      const { csvText, ocrText } = parseGeminiStage1Response(stage1Response.text, !!data.adTextCsvFileContent, !!data.adTextDirect.trim(), data.referenceUrls);

      // Stage1完了後、自動的にStage2を実行
      // 解析結果を直接使用してStage2の処理を実行
      const hasActualCsvText = csvText && csvText.trim() && csvText !== KNOWN_CSV_ERROR_MESSAGE;
      const hasActualOcrText = ocrText && 
                               ocrText.trim() && 
                               ocrText !== KNOWN_OCR_ERROR_MESSAGE &&
                               ocrText !== KNOWN_OCR_NO_IMAGE_MESSAGE;

      if (!hasActualCsvText && !hasActualOcrText) {
        setErrorMessage("広告テキストが直接入力、CSV、または画像OCRのいずれの方法でも提供されていないか、有効なテキストの解析に失敗しました。処理を続行できません。");
        setCurrentStep(AdCheckStep.Error as any);
        setIsLoading(false);
        return;
      }

      // 広告テキストを結合
      const combinedLines = [];
      if (hasActualCsvText) {
        combinedLines.push(...csvText.split('\n'));
      }
      if (hasActualOcrText) {
        combinedLines.push(...ocrText.split('\n'));
      }
      
      const uniqueLines = Array.from(new Set(combinedLines.map(line => line.trim()).filter(line => line !== '')));
      const ad_text_for_gemini = uniqueLines.join('\n');

      if (!ad_text_for_gemini.trim()) {
        setErrorMessage("処理可能な有効な広告テキストがありません。入力内容を確認してください。");
        setCurrentStep(AdCheckStep.Error as any);
        setIsLoading(false);
        return;
      }

      setFinalAdText(ad_text_for_gemini);
      setCurrentStep(AdCheckStep.ProcessingStep3Step4);

      // Stage2: 事実情報取得とレポート生成
      try {
        const stage2Response = await geminiService.runStage2_FactFindAndReport({
          mainSystemPrompt: MAIN_SYSTEM_PROMPT,
          knowledgeBase1: KNOWLEDGE_BASE_1_REQUIRED_OUTPUT,
          knowledgeBase2: KNOWLEDGE_BASE_2_LINE_GUIDELINES,
          knowledgeBase3: KNOWLEDGE_BASE_3_BASIC_AD_RULES,
          knowledgeBase4: KNOWLEDGE_BASE_4_FINANCIAL_LOAN_RULES,
          knowledgeBase5: KNOWLEDGE_BASE_5_COSMETICS_RULES,
          knowledgeBase6: KNOWLEDGE_BASE_6_MEDICAL_RULES,
          finalAdText: ad_text_for_gemini,
          referenceUrls: data.referenceUrls,
          clientSharedInfo: data.clientSharedInfo,
          recheckPrompt: null,
          adTextImagesBase64: data.adTextImagesBase64,
          adCreativeImagesBase64: data.adCreativeImagesBase64
        });

        const responseText = stage2Response.text;
        
        const step3Match = responseText.match(/===== CLIENT_SHARED_INFO_SUMMARY =====\s*([\s\S]*?)\s*===== FACT_BASE_END =====/);
        setStep3FactBase(step3Match ? step3Match[0].trim() : "システムからのステップ3結果の解析に失敗しました。");
        setStep3GroundingMetadata(stage2Response.groundingMetadata || null);

        const step4Match = responseText.match(/## 1\. 認識した広告内容\s*([\s\S]*?)(?=🎉 Zeals 会話型広告 Wチェック完了|$)/);
        const finalReportContent = step4Match ? step4Match[0].trim() : "システムからのステップ4最終レポートの解析に失敗しました。";
        setStep4FinalReport(finalReportContent);
        
        setCurrentStep(AdCheckStep.Complete);

      } catch (error) {
        console.error("ステージ2でのエラー:", error);
        setErrorMessage(`事実情報取得/レポート生成中にエラーが発生しました: ${error instanceof Error ? error.message : String(error)}`);
        setCurrentStep(AdCheckStep.Error as any);
      } finally {
        setIsLoading(false);
      }

    } catch (error) {
      console.error("ステージ1でのエラー:", error);
      setErrorMessage(`広告テキスト/OCR処理中にエラーが発生しました: ${error instanceof Error ? error.message : String(error)}`);
      setCurrentStep(AdCheckStep.Error as any);
      setIsLoading(false);
    }
  }, []);

  const handleOcrVerificationComplete = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    setStep2NeedsVerification(false); 
    setCurrentStep(AdCheckStep.ReviewStep1Step2); 
    setIsLoading(false);
  }, []);

  const proceedToFinalProcessing = useCallback(async (isRecheck: boolean = false) => {
    if (!userInput) {
        setErrorMessage("ユーザー入力が見つかりません。");
        setCurrentStep(AdCheckStep.Error as any);
        return;
    }

    const hasActualCsvText = step1CsvText && step1CsvText.trim() && step1CsvText !== KNOWN_CSV_ERROR_MESSAGE;
    
    const hasActualOcrText = step2CorrectedOcrText && 
                             step2CorrectedOcrText.trim() && 
                             step2CorrectedOcrText !== KNOWN_OCR_ERROR_MESSAGE &&
                             step2CorrectedOcrText !== KNOWN_OCR_NO_IMAGE_MESSAGE;

    if (!isRecheck && !hasActualCsvText && !hasActualOcrText) {
        setErrorMessage("広告テキストが直接入力、CSV、または画像OCRのいずれの方法でも提供されていないか、有効なテキストの解析に失敗しました。処理を続行できません。");
        setCurrentStep(AdCheckStep.Error as any);
        return;
    }
    
    if (isRecheck && !finalAdText) {
        setErrorMessage("再チェックのための既存の広告テキストが見つかりません。");
        setCurrentStep(AdCheckStep.Error as any);
        return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setCurrentStep(AdCheckStep.ProcessingStep3Step4);

    let ad_text_for_gemini: string;
    if (isRecheck && finalAdText) {
        ad_text_for_gemini = finalAdText;
    } else {
        const combinedLines = [];
        if (hasActualCsvText && step1CsvText) {
            combinedLines.push(...step1CsvText.split('\n'));
        }
        if (hasActualOcrText && step2CorrectedOcrText) {
            combinedLines.push(...step2CorrectedOcrText.split('\n'));
        }
        
        const uniqueLines = Array.from(new Set(combinedLines.map(line => line.trim()).filter(line => line !== '')));
        ad_text_for_gemini = uniqueLines.join('\n');

        if (!ad_text_for_gemini.trim() && !isRecheck) {
            setErrorMessage("処理可能な有効な広告テキストがありません。入力内容を確認してください。");
            setCurrentStep(AdCheckStep.Error as any);
            setIsLoading(false);
            return;
        }
        setFinalAdText(ad_text_for_gemini);
    }
    
    try {
        const stage2Response = await geminiService.runStage2_FactFindAndReport({
            mainSystemPrompt: MAIN_SYSTEM_PROMPT,
            knowledgeBase1: KNOWLEDGE_BASE_1_REQUIRED_OUTPUT,
            knowledgeBase2: KNOWLEDGE_BASE_2_LINE_GUIDELINES,
            knowledgeBase3: KNOWLEDGE_BASE_3_BASIC_AD_RULES,
            knowledgeBase4: KNOWLEDGE_BASE_4_FINANCIAL_LOAN_RULES,
            knowledgeBase5: KNOWLEDGE_BASE_5_COSMETICS_RULES,
            knowledgeBase6: KNOWLEDGE_BASE_6_MEDICAL_RULES,
            finalAdText: ad_text_for_gemini,
            referenceUrls: userInput.referenceUrls,
            clientSharedInfo: userInput.clientSharedInfo,
            recheckPrompt: isRecheck ? recheckPrompt : null,
            // Pass images directly for visual checking in Stage 2
            adTextImagesBase64: userInput.adTextImagesBase64,
            adCreativeImagesBase64: userInput.adCreativeImagesBase64
        });

        const responseText = stage2Response.text;
        
        const step3Match = responseText.match(/===== CLIENT_SHARED_INFO_SUMMARY =====\s*([\s\S]*?)\s*===== FACT_BASE_END =====/);
        setStep3FactBase(step3Match ? step3Match[0].trim() : "システムからのステップ3結果の解析に失敗しました。");
        setStep3GroundingMetadata(stage2Response.groundingMetadata || null);

        const step4Match = responseText.match(/## 1\. 認識した広告内容\s*([\s\S]*?)(?=🎉 Zeals 会話型広告 Wチェック完了|$)/);
        let finalReportContent = step4Match ? step4Match[0].trim() : "システムからのステップ4最終レポートの解析に失敗しました。";

        if (isRecheck && recheckPrompt.trim() !== '') {
            const userFeedbackSection = `## ユーザーフィードバックに基づく再チェック\n\n以下のフィードバックを考慮して再評価を行いました：\n\`\`\`\n${recheckPrompt.trim()}\n\`\`\`\n\n--- 再チェック結果 ---\n\n`;
            finalReportContent = userFeedbackSection + finalReportContent;
        }
        setStep4FinalReport(finalReportContent);
        
        setCurrentStep(AdCheckStep.Complete);

    } catch (error) {
        console.error("ステージ2でのエラー:", error);
        setErrorMessage(`事実情報取得/レポート生成中にエラーが発生しました: ${error instanceof Error ? error.message : String(error)}`);
        setCurrentStep(AdCheckStep.Error as any);
    } finally {
        setIsLoading(false);
    }
  }, [userInput, step1CsvText, step2CorrectedOcrText, finalAdText, recheckPrompt]);

  const handleRecheck = useCallback(() => {
    if (!recheckPrompt.trim()) {
      alert("再チェックのための指示・フィードバックを入力してください。");
      return;
    }
    setStep3FactBase(null);
    setStep3GroundingMetadata(null);
    setStep4FinalReport(null);
    setErrorMessage(null);
    setCurrentStep(AdCheckStep.ProcessingStep3Step4); 
    proceedToFinalProcessing(true); 
  }, [recheckPrompt, proceedToFinalProcessing]);


  const getStepData = (stepKey: StepKey): string | null => {
    switch(stepKey) {
        case 'step1CsvText': return step1CsvText;
        case 'step1DetectedUrls': return step1DetectedUrls;
        case 'step1ClientInfo': return step1ClientInfo;
        case 'step2RawOcrText': return step2RawOcrText;
        case 'step2CorrectedOcrText': return step2CorrectedOcrText;
        case 'step3FactBase': return step3FactBase;
        case 'step4FinalReport': return step4FinalReport;
        default: return null;
    }
  };
  
  const updateStepData = (stepKey: StepKey, value: string) => {
    if (stepKey === 'step2CorrectedOcrText') {
        setStep2CorrectedOcrText(value);
    }
  };


  return (
    <div className="min-h-screen container mx-auto p-4 flex flex-col items-center bg-white">
      <header className="w-full mb-8 text-center">
        <h1 className="text-5xl font-bold text-blue-600">
          AI広告リーガルチェックツール
        </h1>
        <p className="text-gray-700 mt-2 font-medium">広告の法的およびコンプライアンスレビューを自動化します。</p>
        <p className="text-gray-600 mt-2 text-sm">
          ポップアップ・リッチメニュー・背景画像のチェックはGeminiのAIチェックでお願いします
          <br />
          <a 
            href="https://gemini.google.com/gem/1-2Vfhl0V49_uy4SidXKYFhgn7PGUIowy?usp=sharing"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 underline"
          >
            https://gemini.google.com/gem/1-2Vfhl0V49_uy4SidXKYFhgn7PGUIowy?usp=sharing
          </a>
        </p>
        <div className="mt-3">
          <a 
            href="https://www.notion.so/zeals-ai/AI-Ver2-2afd8ab456c081359572e583800c7b84"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 underline text-sm flex items-center justify-center gap-1 transition-colors font-semibold"
          >
            <span>📖</span> AIチェックマニュアルはこちら (Notion)
          </a>
        </div>
      </header>

      {isLoading && <LoadingSpinner />}

      <main className="w-full max-w-4xl bg-white shadow-lg rounded-xl p-6 border border-gray-200">
        <Stepper currentStep={currentStep} />

        {errorMessage && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-800 px-4 py-3 rounded relative mb-4 shadow-sm" role="alert">
            <strong className="font-bold">エラー: </strong>
            <span className="block sm:inline">{errorMessage}</span>
          </div>
        )}

        {currentStep === AdCheckStep.Input && (
          <InputForm onSubmit={handleStartCheck} isLoading={isLoading} />
        )}
        
        { (currentStep >= AdCheckStep.ProcessingStep1Step2 && currentStep !== AdCheckStep.Input ) && (
          <StepResultDisplay
            currentAppStep={currentStep}
            getStepData={getStepData}
            updateStepData={updateStepData}
            step2NeedsVerification={step2NeedsVerification}
            onOcrVerificationSubmit={handleOcrVerificationComplete}
            onProceedToFinalProcessing={() => proceedToFinalProcessing(false)}
            onRecheck={handleRecheck}
            recheckPrompt={recheckPrompt}
            setRecheckPrompt={setRecheckPrompt}
            finalAdTextForRecheck={finalAdText}
            groundingMetadata={step3GroundingMetadata}
            userInput={userInput} // 画像データをレポートに含めるためにuserInputを渡す
          />
        )}
         {currentStep !== AdCheckStep.Input && (
            <button
                onClick={() => resetState(true)}
                className="mt-8 bg-white hover:bg-gray-50 text-blue-600 font-bold py-3 px-6 rounded-lg transition duration-150 ease-in-out w-full border-2 border-blue-600 shadow-sm hover:shadow-md"
            >
                新しいチェックを開始
            </button>
        )}
      </main>
      <footer className="w-full text-center mt-12 pb-8 text-gray-600 font-medium">
        <p>&copy; {new Date().getFullYear()} AI広告リーガルチェックツール. Powered by Gemini.</p>
      </footer>
    </div>
  );
};

export default App;
