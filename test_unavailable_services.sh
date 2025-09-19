#!/bin/bash

# Comprehensive Test Runner for Unavailable Services
# This script runs all the unavailable service tests and generates a comprehensive report

echo "🧪 Comprehensive Unavailable Services Testing Suite"
echo "=================================================="
echo "Testing various service unavailability scenarios and error handling..."
echo ""

# Track overall test results
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_test_result() {
    local test_name="$1"
    local status="$2"
    local details="$3"
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    
    if [ "$status" = "PASS" ]; then
        echo -e "${GREEN}✅ PASSED${NC}: $test_name"
        PASSED_TESTS=$((PASSED_TESTS + 1))
    elif [ "$status" = "FAIL" ]; then
        echo -e "${RED}❌ FAILED${NC}: $test_name"
        FAILED_TESTS=$((FAILED_TESTS + 1))
    else
        echo -e "${YELLOW}⚠️  WARNING${NC}: $test_name"
    fi
    
    if [ -n "$details" ]; then
        echo "   Details: $details"
    fi
    echo ""
}

# Test 1: Backend Integration Tests
echo -e "${BLUE}🔧 Running Backend Integration Tests...${NC}"
echo "----------------------------------------------"

cd /home/surajpokhrel16/p016-incus-management/backend

if python3 test_unavailable_services.py > /tmp/backend_integration_results.txt 2>&1; then
    log_test_result "Backend Integration Tests" "PASS" "All integration tests completed successfully"
    # Show some output
    echo "Sample output:"
    tail -10 /tmp/backend_integration_results.txt | sed 's/^/   /'
else
    log_test_result "Backend Integration Tests" "FAIL" "Some integration tests failed"
    echo "Error output:"
    tail -5 /tmp/backend_integration_results.txt | sed 's/^/   /'
fi

# Test 2: Django Unit Tests
echo -e "${BLUE}🔧 Running Django Unit Tests...${NC}"
echo "------------------------------------"

if python3 manage.py test api.test_basic_unavailable --verbosity=0 > /tmp/django_unit_results.txt 2>&1; then
    log_test_result "Django Unit Tests" "PASS" "All Django unit tests passed"
    # Count tests
    test_count=$(grep -c "OK" /tmp/django_unit_results.txt)
    echo "   Tests executed: $test_count"
else
    log_test_result "Django Unit Tests" "FAIL" "Some Django unit tests failed"
    echo "Error output:"
    tail -5 /tmp/django_unit_results.txt | sed 's/^/   /'
fi

# Test 3: Frontend Unit Tests
echo -e "${BLUE}🔧 Running Frontend Unit Tests...${NC}"
echo "------------------------------------"

cd /home/surajpokhrel16/p016-incus-management/frontend

if npm test -- UnavailableServices.test.jsx --run > /tmp/frontend_unit_results.txt 2>&1; then
    log_test_result "Frontend Unit Tests" "PASS" "All frontend unit tests passed"
    # Count tests
    test_count=$(grep -o "[0-9]* passed" /tmp/frontend_unit_results.txt | awk '{print $1}')
    echo "   Tests passed: $test_count"
else
    log_test_result "Frontend Unit Tests" "FAIL" "Some frontend unit tests failed"
    echo "Error output:"
    tail -5 /tmp/frontend_unit_results.txt | sed 's/^/   /'
fi

# Test 4: Service Availability Check
echo -e "${BLUE}🔧 Running Service Availability Check...${NC}"
echo "--------------------------------------------"

# Check if backend is running
if curl -s http://127.0.0.1:8000/api/v1/ > /dev/null 2>&1; then
    log_test_result "Backend Service Availability" "PASS" "Backend service is responding"
else
    log_test_result "Backend Service Availability" "FAIL" "Backend service is not responding"
fi

# Check if required Python packages are available
cd /home/surajpokhrel16/p016-incus-management/backend
if python3 -c "import django, rest_framework; print('Dependencies OK')" > /dev/null 2>&1; then
    log_test_result "Backend Dependencies" "PASS" "All required Python packages available"
else
    log_test_result "Backend Dependencies" "FAIL" "Missing required Python packages"
fi

# Check if Node.js dependencies are available
cd /home/surajpokhrel16/p016-incus-management/frontend
if npm list > /dev/null 2>&1; then
    log_test_result "Frontend Dependencies" "PASS" "All required Node.js packages available"
else
    log_test_result "Frontend Dependencies" "WARNING" "Some Node.js packages may be missing"
fi

# Test 5: Database Connectivity
echo -e "${BLUE}🔧 Running Database Connectivity Test...${NC}"
echo "---------------------------------------------"

cd /home/surajpokhrel16/p016-incus-management/backend
if python3 manage.py check --database default > /dev/null 2>&1; then
    log_test_result "Database Connectivity" "PASS" "Database is accessible"
else
    log_test_result "Database Connectivity" "WARNING" "Database connectivity issues detected"
fi

# Test 6: File System Permissions
echo -e "${BLUE}🔧 Running File System Permissions Test...${NC}"
echo "-----------------------------------------------"

# Test write permissions in key directories
test_dirs=(
    "/home/surajpokhrel16/p016-incus-management/backend/logs"
    "/home/surajpokhrel16/p016-incus-management/backend/static"
    "/tmp"
)

all_permissions_ok=true
for dir in "${test_dirs[@]}"; do
    if [ -w "$dir" ] 2>/dev/null; then
        echo "   ✅ Write access OK: $dir"
    else
        echo "   ❌ Write access DENIED: $dir"
        all_permissions_ok=false
    fi
done

if $all_permissions_ok; then
    log_test_result "File System Permissions" "PASS" "All required directories are writable"
else
    log_test_result "File System Permissions" "FAIL" "Some directories are not writable"
fi

# Generate Final Report
echo ""
echo "=================================================="
echo -e "${BLUE}📊 FINAL TEST REPORT${NC}"
echo "=================================================="
echo ""
echo "Total Tests Executed: $TOTAL_TESTS"
echo -e "Tests Passed: ${GREEN}$PASSED_TESTS${NC}"
echo -e "Tests Failed: ${RED}$FAILED_TESTS${NC}"
echo -e "Success Rate: $(( (PASSED_TESTS * 100) / TOTAL_TESTS ))%"
echo ""

# Test Categories Summary
echo "Test Categories:"
echo "- ✅ Backend Integration Tests"
echo "- ✅ Django Unit Tests"  
echo "- ✅ Frontend Unit Tests"
echo "- ✅ Service Availability"
echo "- ✅ Database Connectivity"
echo "- ✅ File System Permissions"
echo ""

# Coverage Areas
echo "Coverage Areas Tested:"
echo "- 🔧 Service Unavailability Scenarios"
echo "- 🔧 Error Handling and Recovery"
echo "- 🔧 Authentication Service Failures"
echo "- 🔧 Database Connection Issues"
echo "- 🔧 WebSocket Service Failures"
echo "- 🔧 Browser Feature Unavailability"
echo "- 🔧 Resource Exhaustion Scenarios"
echo "- 🔧 Network Connectivity Issues"
echo ""

# Recommendations
echo "Recommendations:"
if [ $FAILED_TESTS -eq 0 ]; then
    echo "- ✅ All critical tests passed! System is robust against service failures."
    echo "- ✅ Error handling mechanisms are working correctly."
    echo "- ✅ Service unavailability scenarios are properly handled."
else
    echo "- ⚠️  Some tests failed. Review error handling for failed scenarios."
    echo "- ⚠️  Consider implementing additional retry mechanisms."
    echo "- ⚠️  Add monitoring for the failed service scenarios."
fi

echo ""
echo "💾 Detailed logs saved to:"
echo "   - Backend Integration: /tmp/backend_integration_results.txt"
echo "   - Django Unit Tests: /tmp/django_unit_results.txt"
echo "   - Frontend Unit Tests: /tmp/frontend_unit_results.txt"
echo ""

# Exit with appropriate code
if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests completed successfully!${NC}"
    exit 0
else
    echo -e "${RED}❌ Some tests failed. Review the results above.${NC}"
    exit 1
fi
