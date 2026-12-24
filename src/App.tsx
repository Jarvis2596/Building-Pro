import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProjectSetupView } from './components/ProjectSetupView';
import { RabEstimatorView } from './components/RabEstimatorView';
import { StudioWorkspace } from './components/StudioWorkspace';
import { TechnicalOutputView } from './components/TechnicalOutputView';
import { TopBar } from './components/TopBar';
import { ValidationMaterialsView } from './components/ValidationMaterialsView';
import { calculateRab } from './domain/calculator';
import { computeStructuralSummary, validateProjectSNI } from './domain/sniEngine';
import { cloneTemplate, getArchStyleInfo } from './domain/templates';
import {
  ArchStyleId,
  DesignParams,
  FloorsCount,
  MaterialSpec,
  Opening,
  ProjectState,
  RegionId,
  Room,
  ValidationIssue,
  WorkflowStep,
} from './domain/types';

const STORAGE_KEY = 'arsini_project_v1';

function createInitialProject(): ProjectState {
  const tpl = cloneTemplate('tipe_45');
  return {
    name: 'Rumah Keluarga Pratama',
    lotWidth: tpl.lotWidth,
    lotDepth: tpl.lotDepth,
    targetArea: tpl.targetArea,
    floors: tpl.floors,
    hasBasement: tpl.hasBasement ?? false,
    archStyle: tpl.archStyle ?? 'tropis',
    soilType: 'sedang',
    activeFloorEdit: 1,
    templateId: tpl.id,
    regionId: 'jabodetabek',
    params: {
      wallHeight: 3.2,
      floorElevation: 0.45,
      roofPitchDeg: 30,
      overhang: 0.8,
      gridSnap: 0.5,
    },
    materials: {
      wall: 'hebel',
      frame: 'aluminium',
      roofStructure: 'baja_ringan',
      roofCover: 'genteng_beton',
      floor: 'keramik_40',
    },
    rooms: tpl.rooms,
    openings: tpl.openings,
    furniture: tpl.furniture,
    manualColumns: [],
    checklistDone: {},
    updatedAt: new Date().toISOString(),
  };
}

function loadProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProject();
    const parsed = JSON.parse(raw) as ProjectState;
    if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
      return createInitialProject();
    }
    return {
      ...createInitialProject(),
      ...parsed,
      hasBasement: Boolean(parsed.hasBasement),
      archStyle: parsed.archStyle ?? 'tropis',
      floors: (parsed.floors === 3 ? 3 : parsed.floors === 2 ? 2 : 1) as FloorsCount,
    };
  } catch {
    return createInitialProject();
  }
}

const MAX_HISTORY = 50;

export default function App() {
  const [project, setProject] = useState<ProjectState>(loadProject);
  const [past, setPast] = useState<ProjectState[]>([]);
  const [future, setFuture] = useState<ProjectState[]>([]);
  const projectRef = useRef(project);
  projectRef.current = project;

  const [activeStep, setActiveStep] = useState<WorkflowStep>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'studio' : 'setup';
  });

  // Persist project changes locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota errors
    }
  }, [project]);

  const summary = useMemo(() => computeStructuralSummary(project), [project]);
  const issues = useMemo(() => validateProjectSNI(project), [project]);
  const rab = useMemo(() => calculateRab(project), [project]);
  const warningCount = issues.filter(
    (i) => i.severity === 'warning' || i.severity === 'error',
  ).length;

  const commitSnapshot = useCallback(() => {
    const snap = projectRef.current;
    setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setFuture([]);
  }, []);

  const applyProject = useCallback(
    (updater: (prev: ProjectState) => ProjectState, recordHistory = true) => {
      if (recordHistory) {
        const snap = projectRef.current;
        setPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
        setFuture([]);
      }
      setProject(updater);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((prevFuture) => [projectRef.current, ...prevFuture.slice(0, MAX_HISTORY - 1)]);
      setProject(previous);
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((prevPast) => [...prevPast.slice(-(MAX_HISTORY - 1)), projectRef.current]);
      setProject(next);
      return prevFuture.slice(1);
    });
  }, []);

  // Global Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const updateProject = (patch: Partial<ProjectState>, recordHistory = true) => {
    applyProject(
      (prev) => ({
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      }),
      recordHistory,
    );
  };

  const handleSelectTemplate = (templateId: string) => {
    const tpl = cloneTemplate(templateId);
    const styleId: ArchStyleId = tpl.archStyle ?? 'tropis';
    const styleInfo = getArchStyleInfo(styleId);
    applyProject((prev) => ({
      ...prev,
      templateId: tpl.id,
      lotWidth: tpl.lotWidth,
      lotDepth: tpl.lotDepth,
      targetArea: tpl.targetArea,
      floors: tpl.floors,
      hasBasement: tpl.hasBasement ?? false,
      archStyle: styleId,
      activeFloorEdit: 1,
      params: {
        ...prev.params,
        wallHeight: styleInfo.defaultWallHeight,
        roofPitchDeg: styleInfo.defaultPitchDeg,
        overhang: styleInfo.defaultOverhang,
      },
      materials: {
        ...prev.materials,
        roofCover: styleInfo.defaultRoofCover,
        frame: styleInfo.defaultFrame,
        floor: styleInfo.defaultFloor,
      },
      rooms: tpl.rooms,
      openings: tpl.openings,
      furniture: tpl.furniture,
      manualColumns: [],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSelectStyle = (styleId: ArchStyleId) => {
    const styleInfo = getArchStyleInfo(styleId);
    applyProject((prev) => ({
      ...prev,
      archStyle: styleId,
      params: {
        ...prev.params,
        wallHeight: styleInfo.defaultWallHeight,
        roofPitchDeg: styleInfo.defaultPitchDeg,
        overhang: styleInfo.defaultOverhang,
      },
      materials: {
        ...prev.materials,
        roofCover: styleInfo.defaultRoofCover,
        frame: styleInfo.defaultFrame,
        floor: styleInfo.defaultFloor,
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateParams = (patch: Partial<DesignParams>, recordHistory = true) => {
    applyProject(
      (prev) => ({
        ...prev,
        params: { ...prev.params, ...patch },
        updatedAt: new Date().toISOString(),
      }),
      recordHistory,
    );
  };

  const handleUpdateMaterials = (patch: Partial<MaterialSpec>) => {
    applyProject((prev) => ({
      ...prev,
      materials: { ...prev.materials, ...patch },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateRoom = (id: string, patch: Partial<Room>, recordHistory = true) => {
    applyProject(
      (prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        updatedAt: new Date().toISOString(),
      }),
      recordHistory,
    );
  };

  const handleAddRoom = (kind: Room['kind'], name: string, x?: number, y?: number) => {
    const w = kind === 'bathroom' ? 2.0 : kind === 'stair' ? 2.0 : kind === 'terrace' ? 2.5 : 3.0;
    const d = kind === 'bathroom' ? 1.5 : kind === 'stair' ? 3.0 : kind === 'terrace' ? 1.5 : 3.0;
    const cur = projectRef.current;
    const newRoom: Room = {
      id: `r-${Date.now().toString(36)}`,
      name,
      kind,
      floor: cur.activeFloorEdit,
      x: x !== undefined ? Math.min(cur.lotWidth - w, Math.max(0, x)) : 0.5,
      y: y !== undefined ? Math.min(cur.lotDepth - d, Math.max(0, y)) : 0.5,
      width: Math.min(w, cur.lotWidth),
      depth: Math.min(d, cur.lotDepth),
    };
    applyProject((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDeleteRoom = (id: string) => {
    applyProject((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== id),
      openings: prev.openings.filter((o) => o.roomId !== id),
      furniture: prev.furniture.filter((f) => f.roomId !== id),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddOpening = (roomId: string, type: Opening['type']) => {
    const newOp: Opening = {
      id: `op-${Date.now().toString(36)}`,
      roomId,
      wall: 'south',
      offsetRatio: 0.5,
      width: type === 'window' ? 1.2 : 0.9,
      height: type === 'window' ? 1.2 : 2.1,
      sillHeight: type === 'window' ? 0.9 : 0,
      type,
    };
    applyProject((prev) => ({
      ...prev,
      openings: [...prev.openings, newOp],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleApplyFix = (issue: ValidationIssue) => {
    const action = issue.fixAction;
    if (!action) return;

    if (action.type === 'add_practical_column') {
      applyProject((prev) => ({
        ...prev,
        manualColumns: [
          ...prev.manualColumns,
          {
            id: `mc-${Date.now().toString(36)}`,
            floor: action.floor,
            x: action.x,
            y: action.y,
            kind: 'praktis',
            widthCm: prev.floors >= 2 ? 15 : 11,
            depthCm: prev.floors >= 2 ? 15 : 11,
            isManual: true,
          },
        ],
        updatedAt: new Date().toISOString(),
      }));
    } else if (action.type === 'add_window') {
      applyProject((prev) => ({
        ...prev,
        openings: [
          ...prev.openings,
          {
            id: `win-fix-${Date.now().toString(36)}`,
            roomId: action.roomId,
            wall: action.wall,
            offsetRatio: 0.5,
            width: 1.4,
            height: 1.3,
            sillHeight: 0.85,
            type: 'window',
          },
        ],
        updatedAt: new Date().toISOString(),
      }));
    } else if (action.type === 'clamp_lot') {
      applyProject((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => {
          const w = Math.min(r.width, prev.lotWidth);
          const d = Math.min(r.depth, prev.lotDepth);
          return {
            ...r,
            width: w,
            depth: d,
            x: Math.max(0, Math.min(prev.lotWidth - w, r.x)),
            y: Math.max(0, Math.min(prev.lotDepth - d, r.y)),
          };
        }),
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleApplyScan = (scan: {
    summary: string;
    lotWidth: number;
    lotDepth: number;
    floors: FloorsCount;
    rooms: Room[];
    openings: Opening[];
  }) => {
    applyProject((prev) => ({
      ...prev,
      lotWidth: scan.lotWidth,
      lotDepth: scan.lotDepth,
      floors: scan.floors,
      activeFloorEdit: 1,
      rooms: scan.rooms,
      openings: scan.openings,
      furniture: [],
      manualColumns: [],
      updatedAt: new Date().toISOString(),
    }));
    setActiveStep('studio');
  };

  const handleToggleChecklist = (key: string) => {
    applyProject((prev) => ({
      ...prev,
      checklistDone: {
        ...prev.checklistDone,
        [key]: !prev.checklistDone[key],
      },
    }));
  };

  const handleExportPdf = () => {
    if (activeStep !== 'output') {
      setActiveStep('output');
      window.setTimeout(() => window.print(), 250);
    } else {
      window.print();
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F9] text-slate-900">
      <TopBar
        activeStep={activeStep}
        onSelectStep={setActiveStep}
        onExportPdf={handleExportPdf}
        warningCount={warningCount}
      />

      {activeStep === 'setup' && (
        <ProjectSetupView
          project={project}
          onUpdate={updateProject}
          onSelectTemplate={handleSelectTemplate}
          onSelectStyle={handleSelectStyle}
          onProceed={() => setActiveStep('studio')}
        />
      )}

      {activeStep === 'studio' && (
        <StudioWorkspace
          project={project}
          summary={summary}
          issues={issues}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onCommitSnapshot={commitSnapshot}
          onUpdateProject={updateProject}
          onUpdateParams={handleUpdateParams}
          onSelectTemplate={handleSelectTemplate}
          onSelectStyle={handleSelectStyle}
          onUpdateRoom={handleUpdateRoom}
          onAddRoom={handleAddRoom}
          onDeleteRoom={handleDeleteRoom}
          onAddOpening={handleAddOpening}
          onApplyFix={handleApplyFix}
          onApplyScan={handleApplyScan}
          onNextStep={() => setActiveStep('validation')}
        />
      )}

      {activeStep === 'validation' && (
        <ValidationMaterialsView
          project={project}
          summary={summary}
          issues={issues}
          onUpdateMaterials={handleUpdateMaterials}
          onApplyFix={handleApplyFix}
          onNextStep={() => setActiveStep('rab')}
        />
      )}

      {activeStep === 'rab' && (
        <RabEstimatorView
          project={project}
          summary={summary}
          rab={rab}
          onChangeRegion={(regionId: RegionId) => updateProject({ regionId })}
          onNextStep={() => setActiveStep('output')}
        />
      )}

      {activeStep === 'output' && (
        <TechnicalOutputView
          project={project}
          summary={summary}
          rab={rab}
          onToggleChecklist={handleToggleChecklist}
        />
      )}
    </div>
  );
}
