import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import ComboDetails from '../combos/ComboDetails';
import { stickFrequencies, positions } from '../../services/enums';
import useLocalStorage from '../hooks/useLocalStorage';
import computeStats from '../../logic/combos/computeStats';
import { generateRandomCombo } from './generatorFunction';
import { initBluetoothControls, getBluetoothEventCount, stopBluetoothControls } from '../../services/bluetoothControls';
import { Range } from 'rc-slider';
import 'rc-slider/assets/index.css';

import Database from "../../services/db";
const db = new Database();

const ComboGenerator = ({ difficultyRangeMax, randomCombo, setRandomCombo }) => {
  const navigate = useNavigate();

  const [generatedCombosCount, setGeneratedCombosCount] = useLocalStorage('randomComboCount', 1);

  const [numberOfTricks, setNumberOfTricks] = useState(3);
  const [allowDuplicates, setAllowDuplicates] = useState(false);
  const [allowConsecutiveTricks, setConsecutiveTricks] = useState(false);
  const [allowSimilarPositions, setAllowSimilarPositions] = useState(true);
  const [allowTransitions, setAllowTransitions] = useState(false);
  const [avgDifficulty, setAvgDifficulty] = useState(-1);
  const [comboName, setComboName] = useState("Random #" + generatedCombosCount);
  const [startFromPosition, setStartFromPosition] = useState(positions.findIndex(item => item === "EXPOSURE"));
  const [finishToFeet, setFinishToFeet] = useState(true);
  const [consecutiveCheckbox, setConsecutiveCheckbox] = useState(false);
  const [startFromCheckbox, setStartFromCheckbox] = useState(false);
  const [difficultyWhitelist, setDifficultyWhitelist] = useState(Array.from({length: difficultyRangeMax}, (_, i) => i+1));
  const [stickFrequencyWhitelist, setStickFrequencyWhitelist] = useState(Array.from({length: stickFrequencies.length}, (_, i) => i));
  const [difficultyRangeMinMax, setDifficultyRangeMinMax] = useState([1, difficultyRangeMax]);

  const [bluetoothInitialized, setBluetoothInitialized] = useState(false);
  const [bluetoothEventCount, setBluetoothEventCount] = useState(0);
  const [bluetoothIndicator, setBluetoothIndicator] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const btTriggeredRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const lastSpeakTimeRef = useRef(0);
  const indicatorTimeoutRef = useRef(null);
  const prevBluetoothCountRef = useRef(0);
  const generateButtonRef = useRef(null);

  useEffect(() => {
    let intervalId;
    if (bluetoothInitialized) {
      // Poll for event count every 500ms and update state
      intervalId = setInterval(() => {
        try {
          const count = getBluetoothEventCount();
          // detect new events
            if (typeof prevBluetoothCountRef.current === 'number' && count > prevBluetoothCountRef.current) {
            // event detected -> flash indicator
            setBluetoothIndicator(true);
            if (indicatorTimeoutRef.current) clearTimeout(indicatorTimeoutRef.current);
            indicatorTimeoutRef.current = setTimeout(() => setBluetoothIndicator(false), 800);
            // trigger combo generation on BT event by clicking the Generate button
                try {
                  // avoid triggering too often: simple rate-limit using `lastSpeakTimeRef`
                  const now = Date.now();
                  if (now - (lastSpeakTimeRef.current || 0) > 1500) {
                    if (generateButtonRef.current && typeof generateButtonRef.current.click === 'function') {
                      // remember that this generation was triggered by a BT event so we can speak the tricks
                      btTriggeredRef.current = true;
                      generateButtonRef.current.click();
                    }
                  }
            } catch (e) { console.warn('Error triggering generation on BT event', e); }
          }
          prevBluetoothCountRef.current = count;
          setBluetoothEventCount(count);
        } catch (e) {
          console.warn('Error reading bluetooth event count: ', e);
        }
      }, 500);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (indicatorTimeoutRef.current) { clearTimeout(indicatorTimeoutRef.current); indicatorTimeoutRef.current = null; }
    };
  }, [bluetoothInitialized]);

  // cleanup-only effect: cancel any ongoing speech when component unmounts
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        isSpeakingRef.current = false;
      }
    };
  }, []);

  

  

  

  const maxDifficulty = difficultyRangeMinMax[1];
  const minDifficulty = difficultyRangeMinMax[0];

  let diffMarksOnRange = {};
  for (let i = 0; i <= difficultyRangeMax; i++){
    diffMarksOnRange[i] = i;
  }

  // Contains all freqs that should be included from the combo
  function updateFreqItem(e) {
    if (e.target.checked) {
      setStickFrequencyWhitelist(stickFrequencyWhitelist.concat(Number(e.target.value)))
    }
    else {
      setStickFrequencyWhitelist(stickFrequencyWhitelist.filter(n => n !== Number(e.target.value)))
    }
  }

  const tricks = useLiveQuery(() => db.getTricksByDiffAndByFreq(difficultyWhitelist,stickFrequencyWhitelist), [difficultyWhitelist, stickFrequencyWhitelist]);

  if (!tricks) return null

  // If the user wants to save the combo it is added to the database
  const saveToCombos = () => {
    db.saveCombo(randomCombo)
      .catch(e => {
        console.warn(e);
      });

    // Increment number of generated combos by 1 so all the combos have unique names
    setGeneratedCombosCount(generatedCombosCount + 1);
    setRandomCombo(null);
    setTimeout(() => {navigate("/combos")}, 100);
  };


  const generateCombo = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    performGenerate();
  }

  // Helper that actually generates the combo without relying on an event object
  
  const performGenerate = () => {
    setRandomCombo(null);

    // find the combo with the given parameters
    let conditions = {
      tricks: tricks,
      positions: positions,
      numberOfTricks: numberOfTricks,
      startFromCheckbox: startFromCheckbox,
      startingPositionIndex: startFromPosition,
      allowDuplicates: allowDuplicates,
      allowConsecutiveTricks: allowConsecutiveTricks,
      allowSimilarPositions: allowSimilarPositions,
      allowTransitions: allowTransitions,
      mustFinishToFeet: finishToFeet,
      avgDifficulty: avgDifficulty,
      minDifficulty: minDifficulty,
      maxDifficulty: maxDifficulty
    }
    const randomTricks = generateRandomCombo(conditions);

    const { minDiff, maxDiff, avgDiff, totalDiff } = computeStats(randomTricks);

    const currentYear = new Date().getFullYear();

    setRandomCombo({
      name: comboName,
      tricks: randomTricks,
      minDiff: minDiff,
      maxDiff: maxDiff,
      avgDiff: avgDiff,
      totalDiff: totalDiff,
      numberOfTricks: numberOfTricks,
      stickFrequency: "Never tried",
      establishedBy: "Generator",
      linkToVideo: "",
      comments: "This combo was randomly generated!",
      yearEstablished: currentYear
    });
    // If this generation was triggered by a BT event, speak the tricks immediately (avoids relying on effects)
    try {
      if (btTriggeredRef.current) {
        if (speechEnabled) {
          speakComboTricks(randomTricks);
        }
        btTriggeredRef.current = false;
      }
    } catch (e) {
      console.warn('Error speaking combo after generation: ', e);
    }
  }

  // Speak the list of tricks' names using Web Speech API (English)
  const speakComboTricks = (tricks) => {
    if (!speechEnabled || !tricks || tricks.length === 0) return;
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis) return;
      // prevent frequent replays
      const now = Date.now();
      if (now - (lastSpeakTimeRef.current || 0) < 1500) {
        // if last speak was less than 1.5s ago, cancel and skip
        return;
      }
      lastSpeakTimeRef.current = now;

      // cancel any existing speech
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;

      // Build sentences - we will speak each trick name in order
      tricks.forEach((t, i) => {
        const text = (t && (t.alias || t.technicalName || t.name || t.trick || t.title)) ? (t.alias || t.technicalName || t.name || t.trick || t.title) : `Trick ${i+1}`;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        // small pause at end
        utter.rate = 1;
        utter.pitch = 1;
        utter.onend = (ev) => {
          // if last utter done, clear speaking flag
          if (i === tricks.length - 1) {
            isSpeakingRef.current = false;
          }
        };
        window.speechSynthesis.speak(utter);
      });
    } catch (e) {
      console.warn('Speech Synthesis error: ', e);
    }
  }
  // Keep a ref to the latest generator so interval handlers call the newest version
  // no ref used; functions are triggered via the form submit or the Generate button click

  const positionList = positions.map((item, i) => {
    return (
      <option value={i} key={i}>{item}</option>
    )
  });

  const refreshDifficultyRangeMinMax = (diffMinMax) => {
    setDifficultyRangeMinMax(diffMinMax);

    let prevMaxDiff = maxDifficulty;
    let maxDiff = diffMinMax[1];
    let prevMinDiff = minDifficulty;
    let minDiff = diffMinMax[0];

    if (maxDiff < prevMaxDiff) {
      setDifficultyWhitelist(difficultyWhitelist.filter((level) => level <= maxDiff));
    } else if (maxDiff > prevMaxDiff) {
      let newDiffList = [...difficultyWhitelist];
      for (let i = 1; i <= maxDiff - prevMaxDiff; i++) {
        newDiffList.push(prevMaxDiff + i);
      }
      setDifficultyWhitelist(newDiffList);
    }

    if (minDiff > prevMinDiff) {
      setDifficultyWhitelist(difficultyWhitelist.filter((level) => level >= minDiff));
    } else if (minDiff < prevMinDiff) {
      let newDiffList = [...difficultyWhitelist];
      for (let i = 1; i <=  prevMinDiff - minDiff; i++) {
        newDiffList.unshift(prevMinDiff - i);
      }
      setDifficultyWhitelist(newDiffList);
    }

    if (maxDiff < 4 && finishToFeet) {
      setFinishToFeet(false);
    } else if(maxDiff >= 4 && !finishToFeet) {
      setFinishToFeet(true);
    }
  }
  

 
  return (
    <div>
      <h3 className="px-1 px-lg-2 mx-0 mb-3 mb-lg-4">Generate a random Combo</h3>

      <form className="px-1 px-lg-2 mx-0" onSubmit={generateCombo}>
        <div className="row justify-content-between">
          <div className="col-12 col-lg-2 mb-3 mb-lg-4">
            <label>Length</label>
            <input
              className="form-control"
              type="number"
              required
              value={numberOfTricks}
              onChange={(e) => setNumberOfTricks(parseInt(e.target.value ?? '0'))}
            />
          </div>

          <div style={{"height": "70px"}} className="col-12 col-lg-10 mb-3 mb-lg-4">
            <label htmlFor="diffRange" className="form-label">Difficulty Range</label>
            <div className="px-2">
              <Range
                id="diffRange"
                step={1}
                value={difficultyRangeMinMax}
                min={0}
                max={difficultyRangeMax}
                marks={diffMarksOnRange}
                onChange={refreshDifficultyRangeMinMax}
              />
            </div>
          </div>
        </div>

        <div>
          <button className="btn btn-link btn-sm mb-3 mb-lg-4 w-100" type="button" data-bs-toggle="collapse" data-bs-target="#advancedDifficultyOptions" aria-expanded="false" aria-controls="collapseExample">
            Advanced Options
          </button>

          <div className="collapse mb-3" id="advancedDifficultyOptions">
            <div className="card card-body">

              <div className="mb-4">
                <div className="btn-group btn-group-vertical row w-100 ps-2 pe-0" data-toggle="buttons" id="specifyStickFreqsDiv">
                  {stickFrequencies.map((item, i) => {
                    return (
                      <div className="skillFreq my-0 py-1 px-2 w-100" freq={i}>
                        <input
                          className="form-check-input"
                          id={i}
                          type="checkbox"
                          value={i}
                          name="stickFrequency"
                          checked={stickFrequencyWhitelist.includes(i)}
                          readOnly={true}
                          onChange={e => updateFreqItem(e)}
                        />
                        <label className="ms-2" freq={i} key={i} for={i}>
                          {item}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Bluetooth controls moved to the end of Advanced Options */}

              <div className="form-check mb-4">
                <label className="form-check-label">
                  Approximate average difficulty (the more tricks the more accurate): {avgDifficulty > 0 && avgDifficulty}
                </label>
                <input
                  id="input_chkbx_avg"
                  defaultValue="False"
                  className="form-check-input"
                  type="checkbox"
                  onClick={(e) => {
                    if (e.target.checked) setAvgDifficulty(minDifficulty + (maxDifficulty - minDifficulty) / 2);
                    else setAvgDifficulty(-1);
                  }}
                />
                <input type="range"
                  disabled={avgDifficulty == -1}
                  className="form-range"
                  onChange={(e) => setAvgDifficulty(e.target.value)}
                  min={minDifficulty}
                  max={maxDifficulty}
                  defaultValue={minDifficulty + (maxDifficulty - minDifficulty) / 2}
                  step="0.5"
                  id="avgDifficultyRange" />
              </div>

              <div className="mb-3">
                <div className="form-row form-check">
                  <label className="form-check-label">Start from</label>
                  <input
                    id="start_from_chkbx"
                    className="form-check-input"
                    type="checkbox"
                    onChange={(e) => { setStartFromCheckbox(e.target.checked); }}
                  />
                  <select
                    id="select_start_from"
                    disabled={!startFromCheckbox}
                    className="form-control"
                    value={startFromPosition}
                    placeholder="EXPOSURE"
                    onChange={(e) => setStartFromPosition(e.target.value)}
                  >
                    {positionList}
                  </select>
                </div>
                <div className="form-row form-check">
                  <label className="form-check-label">Finish to Feet</label>
                  <input
                    checked={finishToFeet}
                    className="form-check-input"
                    type="checkbox"
                    onChange={(e) => setFinishToFeet(e.target.checked)}
                  />
                </div>
              </div>

              <div className="mb-3">
                <div className="form-row">
                  <div className="form-check form-check-inline">
                    <label className="form-check-label">Allow duplicate tricks</label>
                    <input
                      id="input_chkbx_duplicates"
                      className="form-check-input"
                      type="checkbox"
                      onClick={(e) => setAllowDuplicates(e.target.checked)}
                    />
                  </div>
                  <div className="form-check form-check-inline">
                    <label id="consecutiveTricksLabel" className={allowDuplicates ? "form-check-label" : "form-check-label text-muted"}>Allow consecutive tricks</label>
                    <input
                      disabled={!allowDuplicates}
                      id="consecutiveTricks"
                      defaultValue="False"
                      className="form-check-input"
                      type="checkbox"
                      onChange={(e) => setConsecutiveTricks(e.target.checked)}
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="form-row">
                  <div className="form-check form-check-inline">
                    <label className="form-check-label">Allow similar positions</label>
                    <input
                      id="input_chkbx_similar_pos"
                      checked={allowSimilarPositions}
                      className="form-check-input"
                      type="checkbox"
                      onChange={(e) => setAllowSimilarPositions(e.target.checked)}
                    />
                  </div>
                  <div className="form-check form-check-inline">
                    <label className="form-check-label">Allow transitions</label>
                    <input
                      id="transitions"
                      checked={allowTransitions}
                      className="form-check-input"
                      type="checkbox"
                      onChange={(e) => setAllowTransitions(e.target.checked)}
                    />
                  </div>
                </div>

                <hr />
                <div className="d-flex align-items-center justify-content-between">
                  <button
                    className={`btn ${bluetoothInitialized ? 'btn-success' : 'btn-secondary'}`}
                    type="button"
                    onClick={() => {
                      try {
                        stopBluetoothControls();
                        initBluetoothControls();
                        setBluetoothInitialized(true);
                       } catch (e) { console.warn(e); }
                    }}
                  >
                    Use bluetooth controls {getBluetoothEventCount()}
                  </button>
                  <div style={{display: 'flex', alignItems: 'center'}}>
                    <small className="text-muted">BT event</small>
                    <div style={{width: 12, height: 12, borderRadius: 6, backgroundColor: (bluetoothIndicator ? 'green' : '#ccc'), marginLeft: 8, transition: 'background-color 150ms'}} aria-hidden="true" />
                  </div>
                </div>

                <div className="form-check form-check-inline mt-3">
                  <input
                    id="bt_speech_enabled"
                    className="form-check-input"
                    type="checkbox"
                    checked={speechEnabled}
                    onChange={(e) => setSpeechEnabled(e.target.checked)}
                  />
                    {null}
                  <label htmlFor="bt_speech_enabled" className="form-check-label">Read tricks aloud on BT events (English)</label>
                </div>

              </div>
            </div>
          </div>
        </div>

        <div className="row justify-content-around">
          <div className="col">
            <button ref={generateButtonRef} className="col-12 btn btn-primary">Generate</button>
          </div>
          {randomCombo && (
            <div className="col">
              <button className="col-12 btn btn-primary" onClick={saveToCombos}>Add to Combos</button>
            </div>
          )}
        </div>
      </form>
      <br />
      {randomCombo && <ComboDetails comboToShow={randomCombo} />}
    </div>
  );
}

export default ComboGenerator;
