'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { revokeBoardSessionAction, verifyBoardPinAction } from '@/app/match/actions';
import {
  appendDigit,
  isPinComplete,
  isPinVersionRevoked,
  removeLastDigit,
} from '@/domain/board/pin-entry';
import {
  forgetStation,
  isStationRemembered,
  rememberStation,
} from '@/lib/browser/board-session-storage';

const SHAKE_DURATION_MS = 700;

interface Options {
  boardId: string;
  initialPinVersion: number;
  isOrganizer: boolean;
  isInitiallyUnlocked: boolean;
  invalidPinMessage: string;
}

/** PIN entry, verification, remembered unlock state and remote revocation for a referee station. */
export function useBoardPinGate({
  boardId,
  initialPinVersion,
  isOrganizer,
  isInitiallyUnlocked,
  invalidPinMessage,
}: Options) {
  const [activePinVersion, setActivePinVersion] = useState(initialPinVersion);
  const [isPinRevoked, setIsPinRevoked] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(
    () => isOrganizer || isInitiallyUnlocked || isStationRemembered(boardId, initialPinVersion)
  );
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isShaking, setIsShaking] = useState(false);

  const activePinVersionRef = useRef(activePinVersion);
  useEffect(() => {
    activePinVersionRef.current = activePinVersion;
  }, [activePinVersion]);

  const addDigit = useCallback((digit: string) => {
    setPinError(null);
    setEnteredPin((prev) => appendDigit(prev, digit));
  }, []);

  const deleteDigit = useCallback(() => {
    setPinError(null);
    setEnteredPin((prev) => removeLastDigit(prev));
  }, []);

  const clearPin = useCallback(() => {
    setPinError(null);
    setEnteredPin('');
  }, []);

  useEffect(() => {
    if (isUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') addDigit(e.key);
      else if (e.key === 'Backspace') deleteDigit();
      else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') clearPin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlocked, addDigit, deleteDigit, clearPin]);

  // Verify automatically once all digits are entered
  useEffect(() => {
    if (isUnlocked || !isPinComplete(enteredPin)) return;

    let isSubscribed = true;
    (async () => {
      setIsVerifying(true);
      setPinError(null);
      try {
        const result = await verifyBoardPinAction(boardId, enteredPin);
        if (!isSubscribed) return;

        if (result.success) {
          const version = result.pinVersion || activePinVersionRef.current;
          rememberStation(boardId, version);
          setActivePinVersion(version);
          setIsPinRevoked(false);
          setIsUnlocked(true);
        } else {
          setPinError(invalidPinMessage);
          setIsShaking(true);
          setTimeout(() => {
            if (isSubscribed) {
              setIsShaking(false);
              setEnteredPin('');
            }
          }, SHAKE_DURATION_MS);
        }
      } catch {
        if (isSubscribed) {
          setPinError(invalidPinMessage);
          setEnteredPin('');
        }
      } finally {
        if (isSubscribed) setIsVerifying(false);
      }
    })();

    return () => {
      isSubscribed = false;
    };
  }, [enteredPin, isUnlocked, boardId, invalidPinMessage]);

  const lockStation = useCallback(() => {
    forgetStation(boardId);
    revokeBoardSessionAction(boardId);
    setEnteredPin('');
    setPinError(null);
    setIsUnlocked(false);
  }, [boardId]);

  /** Returns true when the remote PIN version invalidated this session and the station was locked. */
  const handleRemotePinVersion = useCallback(
    (remoteVersion: number | null | undefined): boolean => {
      if (!isPinVersionRevoked(remoteVersion, activePinVersionRef.current)) return false;
      setIsUnlocked(false);
      setIsPinRevoked(true);
      setActivePinVersion(remoteVersion as number);
      setEnteredPin('');
      setPinError(null);
      forgetStation(boardId);
      revokeBoardSessionAction(boardId);
      return true;
    },
    [boardId]
  );

  return {
    isUnlocked,
    isPinRevoked,
    enteredPin,
    pinError,
    isVerifying,
    isShaking,
    addDigit,
    deleteDigit,
    clearPin,
    lockStation,
    handleRemotePinVersion,
  };
}
