-- Per-bout, disposable virtual files. The tournament only observes facing.
local folder = assert(getCommandLineValue('-log'):match('^(save/voyage%-[%w%-_]+/)result%.txt$'))
local settings = jsonDecode(folder .. 'controls.json')
local course = settings.lesson
local check, ctx, training, prefix
if course then
    check = dofile(folder .. 'check.lua')
    for _,step in ipairs(course.steps) do
        step.numofmicrosteps = #step.stateno
        step.animno = step.animno or {}
        step.validfortickcount = step.validfortickcount or {}
        step.stephitscount, step.combocountonstep = {}, {}
        if step.validforvarvalpairs then
            step.validforvar, step.validforval = {}, {}
            for i=1,#step.validforvarvalpairs,2 do
                table.insert(step.validforvar,step.validforvarvalpairs[i])
                table.insert(step.validforval,step.validforvarvalpairs[i+1])
            end
        end
        for i=1,step.numofmicrosteps do
            for key,default in pairs({hitcount=1,isthrow=false,ishelper=false,isproj=false,iscounterhit=false}) do
                step[key]=step[key] or {}
                if step[key][i]==nil then step[key][i]=default end
            end
            step.stephitscount[i],step.combocountonstep[i]=0,0
        end
    end
    course.tutorialstep = course.steps
    training={tutorial={course},currenttutorialstep=1,currenttutorialmicrostep=1,combocounter=0,validfortickcount=0}
    ctx={tutorials=training}
end
if settings.mode then prefix = '_iksys_' .. settings.mode end
local dummyMode={stand=0,crouch=1,jump=2,wjump=3}
local jam={a=1,b=2,c=3,x=4,y=5,z=6,start=7}
local distances={any=0,close=1,medium=2,far=3}
local last
hook.add('loop','boardFightingTouch',function()
    if roundState()~=2 then return end
    local prev = id()
    if not player(1) then return end
    local f1=facing()
    local f2=-f1
    if player(2) then
        f2=facing()
        if prefix then
            local opts = course or settings
            mapSet(prefix .. 'DummyMode',dummyMode[opts.dummymode] or 0)
            mapSet(prefix .. 'ButtonJam',jam[opts.dummybuttonjam] or 0)
            mapSet(prefix .. 'GuardMode',opts.guardmode=='auto' and (course and 2 or 1) or 0)
            mapSet(prefix .. 'Distance',distances[opts.distance] or 0)
            mapSet(prefix .. 'DummyControl',0)
        end
    end
    if course and not training.completed then
        player(1)
        check(ctx,1,training.currenttutorialstep,training.currenttutorialmicrostep)
    end
    local frame=table.concat({f1,f2,training and training.currenttutorialstep or 0,training and training.completed and 1 or 0},',')
    if last~=frame then
        local out=assert(io.open(folder..'touch-state','w'))
        out:write(frame)
        out:close()
        last=frame
    end
    playerId(prev)
end)

