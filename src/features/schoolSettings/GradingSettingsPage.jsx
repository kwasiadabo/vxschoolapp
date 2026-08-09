import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchGradingSettings, updateGradingWeights, updateGradeBands, updateClassworkSource, updateAssessmentSettings,
} from '../assessment/api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { AssessmentIcon, ChevronIcon } from '../../app/AppLayout';

function makeBandId() {
  return Math.random().toString(36).slice(2);
}

// Common splits schools actually use — a quick-pick shortcut for the
// underlying percentage inputs, not a replacement for them; any custom split
// is still just a matter of typing a different number in the first field.
const WEIGHT_PRESETS = [30, 40, 50, 60, 70];

export function GradingSettingsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [caPercent, setCaPercent] = useState('30');
  const [examPercent, setExamPercent] = useState('70');
  const [bands, setBands] = useState([]);
  const [classworkSourceMode, setClassworkSourceMode] = useState('MANUAL');
  const [classworkPercent, setClassworkPercent] = useState('50');
  const [projectPercent, setProjectPercent] = useState('50');
  const [passMarkPercent, setPassMarkPercent] = useState('');
  const [bestAggregateSubjectCount, setBestAggregateSubjectCount] = useState('');

  const { data, isLoading } = useQuery({ queryKey: ['grading-settings'], queryFn: fetchGradingSettings });

  useEffect(() => {
    if (!data) return;
    setCaPercent(String(Math.round(data.caWeight * 100)));
    setExamPercent(String(Math.round(data.examWeight * 100)));
    setBands(data.gradeBands.map((b) => ({ ...b, key: makeBandId() })));
    setClassworkSourceMode(data.classworkSourceMode);
    setClassworkPercent(String(Math.round(data.classworkWeight * 100)));
    setProjectPercent(String(Math.round(data.projectWeight * 100)));
    setPassMarkPercent(data.passMarkPercent === null ? '' : String(data.passMarkPercent));
    setBestAggregateSubjectCount(data.bestAggregateSubjectCount === null ? '' : String(data.bestAggregateSubjectCount));
  }, [data]);

  // Every grade band's own label doubles as its grade-point value on a
  // numeric (BECE-style 1-9) scale — the "best N" aggregate only makes
  // sense there; on a letter scale (A/B/C...) there's no point value to
  // sum, so the report card omits that line regardless of this setting
  // (see reportCards/service.js#buildReportCardPayload).
  const bandsAreNumeric = bands.length > 0 && bands.every((b) => Number.isInteger(Number(b.grade)));

  const weightsMutation = useMutation({
    mutationFn: updateGradingWeights,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grading-settings'] });
      toast.success('Grading weights saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save weights.')),
  });

  const classworkSourceMutation = useMutation({
    mutationFn: updateClassworkSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grading-settings'] });
      toast.success('Classwork source saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save classwork source.')),
  });

  const bandsMutation = useMutation({
    mutationFn: updateGradeBands,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grading-settings'] });
      toast.success('Grade scale saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save grade scale.')),
  });

  const assessmentSettingsMutation = useMutation({
    mutationFn: updateAssessmentSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['grading-settings'] });
      toast.success('Report card settings saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save report card settings.')),
  });

  const handleCaChange = (value) => {
    setCaPercent(value);
    const numeric = Number(value);
    if (!Number.isNaN(numeric)) setExamPercent(String(100 - numeric));
  };

  const handleSaveWeights = (e) => {
    e.preventDefault();
    const ca = Number(caPercent) / 100;
    const exam = Number(examPercent) / 100;
    weightsMutation.mutate({ caWeight: ca, examWeight: exam });
  };

  const handleClassworkPercentChange = (value) => {
    setClassworkPercent(value);
    const numeric = Number(value);
    if (!Number.isNaN(numeric)) setProjectPercent(String(100 - numeric));
  };

  const handleSaveClassworkSource = (e) => {
    e.preventDefault();
    classworkSourceMutation.mutate({
      classworkSourceMode,
      classworkWeight: Number(classworkPercent) / 100,
      projectWeight: Number(projectPercent) / 100,
    });
  };

  const updateBand = (key, field, value) => {
    setBands((prev) => prev.map((b) => (b.key === key ? { ...b, [field]: value } : b)));
  };

  const addBand = () => {
    setBands((prev) => [...prev, {
      key: makeBandId(), minScore: '', maxScore: '', grade: '', remark: '',
    }]);
  };

  const removeBand = (key) => {
    setBands((prev) => prev.filter((b) => b.key !== key));
  };

  const handleSaveBands = (e) => {
    e.preventDefault();
    bandsMutation.mutate(bands.map(({ key: _key, ...band }) => band));
  };

  const handleSaveAssessmentSettings = (e) => {
    e.preventDefault();
    assessmentSettingsMutation.mutate({
      passMarkPercent: passMarkPercent === '' ? null : Number(passMarkPercent),
      bestAggregateSubjectCount: bestAggregateSubjectCount === '' ? null : Number(bestAggregateSubjectCount),
    });
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AssessmentIcon /></span>
        <div className="page-header-text">
          <h2>Grading Settings</h2>
          <p className="page-subhead">
            Configure how classwork and exam marks are weighted, and the grade scale used on report cards and mark
            sheets. The two weights must add up to 100%, and grade bands should cover the full 0–100 range with no
            gaps or overlaps.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      <PageCard>
        <form onSubmit={handleSaveWeights}>
          <PageCard.Header>
            <h3>Classwork / Exam weighting</h3>
          </PageCard.Header>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="ca-percent">Classwork (%)</label>
                <input
                  id="ca-percent"
                  type="number"
                  min="1"
                  max="99"
                  value={caPercent}
                  onChange={(e) => handleCaChange(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="exam-percent">Exam (%)</label>
                <input id="exam-percent" type="number" value={examPercent} disabled />
              </div>
            </div>
            <div className="row-actions">
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset}
                  className="button-link"
                  onClick={() => handleCaChange(String(preset))}
                >
                  {preset}/{100 - preset}
                </button>
              ))}
            </div>
            <p className="form-field-hint">The two must sum to 100% — the exam percentage is filled in automatically.</p>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={weightsMutation.isPending}>
                {weightsMutation.isPending ? 'Saving…' : 'Save weighting'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

      <PageCard>
        <form onSubmit={handleSaveClassworkSource}>
          <PageCard.Header>
            <div>
              <h3>Classwork source</h3>
              <p className="form-field-hint">
                Choose whether the &quot;Classwork&quot; figure on Exam Scores is typed in by the teacher, or worked out
                automatically from the Classwork and Project score grids.
              </p>
            </div>
          </PageCard.Header>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
            <div className="form-field">
              <label id="classwork-source-label">Classwork source</label>
              <div className="radio-option-group" role="radiogroup" aria-labelledby="classwork-source-label">
                <label className={`radio-option${classworkSourceMode === 'MANUAL' ? ' active' : ''}`}>
                  <input
                    type="radio"
                    name="classwork-source"
                    value="MANUAL"
                    checked={classworkSourceMode === 'MANUAL'}
                    onChange={() => setClassworkSourceMode('MANUAL')}
                  />
                  <span className="radio-option-body">
                    <span className="radio-option-label">Manual entry</span>
                    <span className="radio-option-hint">Teachers type the classwork mark directly, as today.</span>
                  </span>
                </label>
                <label className={`radio-option${classworkSourceMode === 'COMPUTED' ? ' active' : ''}`}>
                  <input
                    type="radio"
                    name="classwork-source"
                    value="COMPUTED"
                    checked={classworkSourceMode === 'COMPUTED'}
                    onChange={() => setClassworkSourceMode('COMPUTED')}
                  />
                  <span className="radio-option-body">
                    <span className="radio-option-label">Computed from Classwork + Project</span>
                    <span className="radio-option-hint">
                      Averaged from the Classwork and Project score grids, blended by the weights below.
                    </span>
                  </span>
                </label>
              </div>
            </div>

            {classworkSourceMode === 'COMPUTED' && (
              <>
                <div className="fee-amount-scope-row">
                  <div className="form-field">
                    <label htmlFor="classwork-percent">Classwork average (%)</label>
                    <input
                      id="classwork-percent"
                      type="number"
                      min="1"
                      max="99"
                      value={classworkPercent}
                      onChange={(e) => handleClassworkPercentChange(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="project-percent">Project average (%)</label>
                    <input id="project-percent" type="number" value={projectPercent} disabled />
                  </div>
                </div>
                <div className="row-actions">
                  {WEIGHT_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      className="button-link"
                      onClick={() => handleClassworkPercentChange(String(preset))}
                    >
                      {preset}/{100 - preset}
                    </button>
                  ))}
                </div>
                <p className="form-field-hint">
                  If a student has no Project scores yet (or no Classwork scores), the mark uses whichever category is
                  available on its own until both are recorded.
                </p>
              </>
            )}
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={classworkSourceMutation.isPending}>
                {classworkSourceMutation.isPending ? 'Saving…' : 'Save classwork source'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

      <PageCard>
        <form onSubmit={handleSaveBands}>
          <PageCard.Header>
            <h3>Grade scale</h3>
          </PageCard.Header>
          <PageCard.Body flush>
            <div className="table-scroll">
              <table className="fee-grid">
                <thead>
                  <tr>
                    <th>Min score</th>
                    <th>Max score</th>
                    <th>Grade</th>
                    <th>Remark</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {bands.map((band) => (
                    <tr key={band.key}>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="fee-grid-input"
                          value={band.minScore}
                          onChange={(e) => updateBand(band.key, 'minScore', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="fee-grid-input"
                          value={band.maxScore}
                          onChange={(e) => updateBand(band.key, 'maxScore', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="fee-grid-input"
                          value={band.grade}
                          onChange={(e) => updateBand(band.key, 'grade', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="fee-grid-input"
                          value={band.remark}
                          onChange={(e) => updateBand(band.key, 'remark', e.target.value)}
                        />
                      </td>
                      <td>
                        <button type="button" className="button-link" onClick={() => removeBand(band.key)}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="button" onClick={addBand}>Add band</button>
              <button type="submit" disabled={bandsMutation.isPending}>
                {bandsMutation.isPending ? 'Saving…' : 'Save grade scale'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>

      <PageCard>
        <form onSubmit={handleSaveAssessmentSettings}>
          <PageCard.Header>
            <div>
              <h3>Report card settings</h3>
              <p className="form-field-hint">
                Both optional — the report card simply omits a line it drives until it&apos;s set.
              </p>
            </div>
          </PageCard.Header>
          <PageCard.Body style={{ maxWidth: 480 }} className="modal-form">
            <div className="fee-amount-scope-row">
              <div className="form-field">
                <label htmlFor="pass-mark-percent">Pass mark (%)</label>
                <input
                  id="pass-mark-percent"
                  type="number"
                  min="0"
                  max="100"
                  value={passMarkPercent}
                  onChange={(e) => setPassMarkPercent(e.target.value)}
                  placeholder="e.g. 50"
                />
                <p className="form-field-hint">Drives the Subjects Passed/Failed counts on the report card.</p>
              </div>
              <div className="form-field">
                <label htmlFor="best-aggregate-count">Best subjects (aggregate)</label>
                <input
                  id="best-aggregate-count"
                  type="number"
                  min="1"
                  value={bestAggregateSubjectCount}
                  onChange={(e) => setBestAggregateSubjectCount(e.target.value)}
                  placeholder="e.g. 6"
                  disabled={!bandsAreNumeric}
                />
                <p className="form-field-hint">
                  {bandsAreNumeric
                    ? 'How many of the student\'s best grade-point subjects to sum for the aggregate.'
                    : 'Only applies once every grade in the scale above is a plain number (e.g. a 1-9 scale) — grade-point aggregate has no meaning on a letter scale.'}
                </p>
              </div>
            </div>
          </PageCard.Body>
          <PageCard.Footer>
            <div className="modal-actions">
              <button type="submit" disabled={assessmentSettingsMutation.isPending}>
                {assessmentSettingsMutation.isPending ? 'Saving…' : 'Save report card settings'}
              </button>
            </div>
          </PageCard.Footer>
        </form>
      </PageCard>
    </div>
  );
}
